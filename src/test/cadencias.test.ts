/** Testes das cadências: follow-up pela cadência, pausa, fim no banco, não contatar. Autor: Pedro. */
import { describe, expect, it } from "vitest";
import { criarBase, sementes } from "../dados";
import { REGUA } from "../config";
import { aplicarEvento, iniciarLead } from "../regras/motor";
import { followups } from "../regras/metricas";
import { proximoPasso } from "../regras/inbox";
import {
  CADENCIAS_INICIAIS,
  adicionarEtapa,
  avisosCadencia,
  avisosTroca,
  cadenciaDoLead,
  definirCadencias,
  editarEtapa,
  excluirEtapa,
  moverEtapa,
  type Cadencia,
} from "../regras/cadencias";
import scriptsJson from "../dados/scripts.json";
import { scriptDaEtapa, type Script } from "../regras/scripts";
import type { Evento, Lead } from "../modelo";

const SCRIPTS = scriptsJson as Script[];
const base = criarBase();
const seed = sementes.find((s) => s.funil === "principal")!;
let n = 0;
const ev = (tipo: Evento["tipo"], em: string, extra: Partial<Evento> = {}): Evento => ({
  id: "cad-" + ++n,
  lead_id: seed.id,
  tipo,
  em,
  canal: "whatsapp",
  direcao: "saida",
  autor: { id: "sdr-1", nome: "Lia Venturi", papel: "sdr" },
  texto: "Oi! O que mais pesa na sua rotina hoje?",
  ...extra,
});
const entrada = (em = "2026-11-09T09:00:00-03:00") =>
  aplicarEvento(iniciarLead(seed), ev("entrada", em, { canal: "formulario", direcao: "interno", autor: { id: "sistema", nome: "Sistema", papel: "sistema" }, texto: "Entrou." }));
const contatado = (em = "2026-11-09T09:05:00-03:00") => aplicarEvento(entrada(), ev("mensagem", em));
const doLead = (l: Lead, em: string) =>
  aplicarEvento(l, ev("mensagem", em, { direcao: "entrada", autor: { id: seed.id, nome: seed.nome, papel: "lead" }, texto: "Oi, vi agora." }));

describe("Cadências: escolha da cadência do lead", () => {
  it("funil principal usa a cadência padrão, igual à régua de 8 toques", () => {
    const padrao = CADENCIAS_INICIAIS.find((c) => c.padrao)!;
    expect(padrao.nome).toBe("Cadência padrão");
    expect(padrao.etapas.map((e) => e.dia)).toEqual(REGUA.cadencia);
    for (const l of base.filter((x) => x.funil === "principal" && x.etapa !== "no-show")) {
      const pelaCadencia = followups(l).map((x) => [x.dia, x.em, x.devido, x.feito]);
      const pelaRegua = followups(l, REGUA, false, null).map((x) => [x.dia, x.em, x.devido, x.feito]);
      expect(pelaCadencia, l.id).toEqual(pelaRegua);
    }
  });
  it("no-show usa a cadência de no-show; reativação usa o reengajamento", () => {
    const ns = base.find((l) => l.etapa === "no-show");
    if (ns) expect(cadenciaDoLead(ns)?.id).toBe("cad-noshow");
    const re = base.find((l) => l.funil === "reativacao")!;
    expect(cadenciaDoLead(re)?.id).toBe("cad-reengajamento");
  });
  it("a cadência escolhida pela SDR vale mais que a regra", () => {
    const l = aplicarEvento(contatado(), ev("cadencia", "2026-11-09T09:06:00-03:00", { direcao: "interno", texto: "Cadência escolhida.", payload: { cadencia_id: "cad-reengajamento" } }));
    expect(cadenciaDoLead(l)?.id).toBe("cad-reengajamento");
    expect(followups(l).map((x) => x.dia)).toEqual([2, 5, 10]);
  });
  it("sem cadência possível, a régua é o plano B", () => {
    definirCadencias([]);
    try {
      expect(followups(contatado()).map((x) => x.dia)).toEqual(REGUA.cadencia);
    } finally {
      definirCadencias(CADENCIAS_INICIAIS);
    }
  });
  it("cada follow-up traz canal, script, posição e se é o último", () => {
    const f = followups(contatado());
    expect(f[1]).toMatchObject({ dia: 2, canal: "ligacao", script_id: "s-ligacao-inicial", indice: 1, total: 8, ultima: false });
    expect(f[2]).toMatchObject({ dia: 3, canal: "mensagem", script_id: "s-followup-d3", indice: 2, total: 8, ultima: false });
    expect(f.at(-1)?.ultima).toBe(true);
  });
});

describe("Cadências: andamento", () => {
  it("D1 fica devido um dia depois do primeiro contato e some quando feito", () => {
    const l = contatado();
    const d1 = followups(l).find((x) => x.dia === 1)!;
    expect(d1.devido).toBe(true);
    expect(d1.feito).toBe(false);
    const feito = aplicarEvento(l, ev("mensagem", "2026-11-10T10:00:00-03:00", { texto: "Separei uma ideia.", payload: { followup_dia: 1 } }));
    expect(followups(feito).find((x) => x.dia === 1)!.feito).toBe(true);
  });
  it("resposta do lead pausa a cadência: a contagem recomeça da resposta", () => {
    const l = doLead(contatado(), "2026-11-12T18:00:00-03:00");
    expect(followups(l).some((x) => x.devido)).toBe(false);
  });
  it("fim da cadência leva ao Banco", () => {
    const l = contatado();
    const fim = aplicarEvento(l, ev("cadencia", "2026-11-12T18:10:00-03:00", { direcao: "interno", texto: "Sem resposta no fim da cadência.", payload: { dia: 14, followup_dia: 14, sem_resposta: true, fim_cadencia: true } }));
    expect(fim.etapa).toBe("banco");
    expect(fim.historico.at(-1)?.motivo).toMatch(/Cadência encerrada sem resposta/);
    expect(followups(fim)).toEqual([]);
  });
  it("fim de outra cadência (D10) também leva ao Banco", () => {
    const l = contatado();
    const fim = aplicarEvento(l, ev("cadencia", "2026-11-12T18:10:00-03:00", { direcao: "interno", texto: "Fim.", payload: { dia: 10, followup_dia: 10, sem_resposta: true, fim_cadencia: true } }));
    expect(fim.etapa).toBe("banco");
  });
  it("não contatar para tudo", () => {
    const parou = aplicarEvento(contatado(), ev("opt_out", "2026-11-10T10:00:00-03:00", { direcao: "entrada", autor: { id: seed.id, nome: seed.nome, papel: "lead" }, texto: "Pare." }));
    expect(followups(parou)).toEqual([]);
    expect(() => aplicarEvento(parou, ev("mensagem", "2026-11-11T10:00:00-03:00", { payload: { followup_dia: 1 } }))).toThrow(/bloqueado/);
    expect(scriptDaEtapa(SCRIPTS, parou, "followup", 1)).toBeNull();
  });
  it("o passo Follow-up do copiloto acha o script da etapa da cadência", () => {
    const l = contatado();
    const passo = proximoPasso(l);
    expect(passo.acao).toBe("followup");
    const fu = followups(l).find((x) => x.devido && !x.feito)!;
    const s = scriptDaEtapa(SCRIPTS, l, passo.acao, fu.dia);
    expect(s?.script.id).toBe(fu.script_id);
  });
});

describe("Cadências: editor", () => {
  const padrao = structuredClone(CADENCIAS_INICIAIS.find((c) => c.padrao)!) as Cadencia;
  it("arrastar troca a sequência e mantém os dias crescentes", () => {
    const m = moverEtapa(padrao, 7, 0);
    expect(m.etapas.map((e) => e.nome)[0]).toBe("Encerramento respeitoso");
    expect(m.etapas.map((e) => e.dia)).toEqual([1, 2, 3, 5, 7, 9, 11, 14]);
    expect(moverEtapa(padrao, 0, 9)).toBe(padrao);
  });
  it("mudar o dia reordena; incluir e excluir etapa", () => {
    const e = editarEtapa(padrao, "cad-padrao-d1", { dia: 10 });
    expect(e.etapas.map((x) => x.dia)).toEqual([2, 3, 5, 7, 9, 10, 11, 14]);
    const mais = adicionarEtapa(padrao);
    expect(mais.etapas).toHaveLength(9);
    expect(mais.etapas.at(-1)!.dia).toBeGreaterThan(14);
    expect(excluirEtapa(mais, mais.etapas.at(-1)!.id).etapas).toHaveLength(8);
  });
  it("vincular script que não está aprovado gera aviso", () => {
    const e = editarEtapa(padrao, "cad-padrao-d7", { script_id: "s-qualificacao-rapida" });
    expect(avisosCadencia(e, SCRIPTS).map((a) => a.texto).join()).toMatch(/sem aprovação/);
    expect(avisosCadencia(padrao, SCRIPTS)).toEqual([]);
  });
  it("as cadências de exemplo só usam scripts aprovados", () => {
    for (const c of CADENCIAS_INICIAIS) expect(avisosCadencia(c, SCRIPTS), c.id).toEqual([]);
  });
  it("a cadência padrão tem 8 toques e nenhum intervalo de 7 dias", () => {
    const p = CADENCIAS_INICIAIS.find((c) => c.padrao)!;
    expect(p.etapas).toHaveLength(8);
    expect(avisosTroca(p)).toEqual([]);
  });
  it("cadência curta ou com intervalo longo avisa sobre a troca de SDR", () => {
    const re = CADENCIAS_INICIAIS.find((c) => c.id === "cad-reengajamento")!;
    expect(avisosTroca(re).map((a) => a.texto).join(" ")).toMatch(/Tem 3 etapas/);
    const longa = editarEtapa(structuredClone(padrao), "cad-padrao-d14", { dia: 20 });
    expect(avisosTroca(longa).map((a) => a.texto).join(" ")).toMatch(/De D11 a D20 passam 9 dias/);
    const noShow = CADENCIAS_INICIAIS.find((c) => c.gatilho === "no_show")!;
    expect(avisosTroca(noShow)).toEqual([]);
  });
});
