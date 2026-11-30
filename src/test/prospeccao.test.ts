/** Testes da Prospecção: fila do dia, tentativa N, canal, importação, quentes. Autor: Pedro. */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { criarBase } from "../dados";
import { REGUA } from "../config";
import { aplicarEvento, hidratar } from "../regras/motor";
import scriptsJson from "../dados/scripts.json";
import type { Script } from "../regras/scripts";
import { passaFiltro } from "../regras/inbox";
import {
  contagemDoDia,
  emSilencio,
  filaDoDia,
  horarioDeResposta,
  lerCsv,
  metasDoDia,
  prepararLista,
  quente,
  sinaisQuente,
  validarTelefone,
} from "../regras/prospeccao";
import type { Evento, Lead } from "../modelo";

const SCRIPTS = scriptsJson as Script[];
const base = criarBase();
const csv = readFileSync(resolve("docs/exemplos/lista-ficticia.csv"), "utf8");
const lista = () => prepararLista(lerCsv(csv), { nomeLista: "Evento de novembro", sdr: "rodizio", existentes: base, origem: "Evento" });
const importados = () => lista().seeds.map((s) => hidratar(s));
const sdrEv = (l: Lead, tipo: Evento["tipo"], payload: Record<string, any>, texto = "Oi! O que mais pesa na sua rotina hoje?"): Evento => ({
  id: `t-${l.id}-${Math.random().toString(36).slice(2, 7)}`,
  lead_id: l.id,
  tipo,
  em: REGUA.agora,
  canal: "whatsapp",
  direcao: tipo === "cadencia" ? "interno" : "saida",
  autor: { id: l.sdr_id, nome: "Lia Venturi", papel: "sdr" },
  texto,
  payload,
});

describe("Prospecção: telefone e importação", () => {
  it("valida DDI 55, DDD e 9º dígito", () => {
    expect(validarTelefone("+55 83 90000-0101")).toMatchObject({ ok: true, e164: "+5583900000101" });
    expect(validarTelefone("(81) 90000-0102")).toMatchObject({ ok: true });
    expect(validarTelefone("+55 20 90000-0107")).toMatchObject({ ok: false, motivo: expect.stringMatching(/DDD 20/) });
    expect(validarTelefone("+55 83 80000-0108")).toMatchObject({ ok: false, motivo: expect.stringMatching(/9º dígito/) });
    expect(validarTelefone("+1 415 555 0100")).toMatchObject({ ok: false });
  });
  it("lê o CSV de exemplo, remove duplicado e avisa quem já está na base", () => {
    const { seeds, relatorio } = lista();
    expect(relatorio).toHaveLength(10);
    expect(seeds).toHaveLength(6);
    const st = (s: string) => relatorio.filter((r) => r.status === s).map((r) => r.nome);
    expect(st("duplicado_arquivo")).toEqual(["Henrique Lagomar"]);
    expect(st("ja_existe")).toEqual(["Amélia Valeverde"]);
    expect(relatorio.find((r) => r.status === "ja_existe")!.motivo).toMatch(/L-0001/);
    expect(st("invalido").sort()).toEqual(["Clara Montebrisa", "Davi Serralume"]);
  });
  it("rodízio distribui entre as SDRs; escolha fixa usa uma só", () => {
    const sdrs = lista().seeds.map((s) => s.sdr_id);
    expect(new Set(sdrs).size).toBe(2);
    const fixo = prepararLista(lerCsv(csv), { nomeLista: "X", sdr: "sdr-2", existentes: base, origem: "Evento" }).seeds;
    expect(fixo.every((s) => s.sdr_id === "sdr-2")).toBe(true);
  });
  it("lista vira lead novo, com nome da lista, sem nenhum envio", () => {
    const ls = importados();
    expect(ls.every((l) => l.etapa === "novo" && l.lista === "Evento de novembro" && !l.primeiro_contato)).toBe(true);
    expect(ls.every((l) => l.eventos.every((e) => e.direcao !== "saida"))).toBe(true);
  });
  it("CSV sem colunas obrigatórias dá erro claro", () => {
    expect(() => lerCsv("nome;cidade\nA;B")).toThrow(/nome e whatsapp/);
  });
});

describe("Prospecção: fila do dia", () => {
  const todos = [...base, ...importados()];
  const fila = filaDoDia(todos, SCRIPTS);
  it("lead importado entra como tentativa 1 com script de abertura aprovado", () => {
    const item = fila.find((x) => x.lead.lista === "Evento de novembro")!;
    expect(item.tipo).toBe("abertura");
    expect(item.tentativa).toBe(1);
    expect(item.total).toBe(1 + REGUA.cadencia.length);
    expect(item.canal).toBe("mensagem");
    expect(SCRIPTS.find((s) => s.id === item.script_id)?.status).toBe("aprovado");
  });
  it("indicação recebe a abertura por indicação", () => {
    const sofia = fila.find((x) => x.lead.nome === "Sofia Ventoleste")!;
    expect(sofia.script_id).toBe("s-abertura-indicacao");
  });
  it("follow-up devido traz tentativa N de M, canal e script da cadência", () => {
    const fu = fila.filter((x) => x.tipo === "followup");
    expect(fu.length).toBeGreaterThan(0);
    for (const x of fu) {
      expect(x.tentativa).toBeGreaterThanOrEqual(2);
      expect(x.tentativa).toBeLessThanOrEqual(x.total);
      if (x.script_id) expect(SCRIPTS.find((s) => s.id === x.script_id)?.status).toBe("aprovado");
    }
    expect(fu.some((x) => x.canal === "ligacao") || fu.some((x) => x.canal === "mensagem")).toBe(true);
  });
  it("não contatar e etapas encerradas ficam fora", () => {
    for (const x of fila) {
      expect(x.lead.nao_contatar).toBe(false);
      expect(["vendido", "perdido", "desqualificado", "banco", "agora_nao"]).not.toContain(x.lead.etapa);
    }
  });
  it("registrar envio marca feito hoje e o contador anda", () => {
    const item = fila.find((x) => x.lead.lista === "Evento de novembro")!;
    const antes = contagemDoDia(fila);
    const l2 = aplicarEvento(item.lead, sdrEv(item.lead, "mensagem", { fila: true, script_id: item.script_id, versao: 2, editado: false }));
    const fila2 = filaDoDia(todos.map((l) => (l.id === l2.id ? l2 : l)), SCRIPTS);
    const feito = fila2.find((x) => x.lead.id === l2.id)!;
    expect(feito.feito).toBe(true);
    expect(contagemDoDia(fila2).feitos).toBe(antes.feitos + 1);
    expect(contagemDoDia(fila2).total).toBe(antes.total);
    // Sem resposta marca o resultado; não some da fila do dia.
    const l3 = aplicarEvento(l2, sdrEv(l2, "cadencia", { fila: true, sem_resposta: true }, "Sem resposta."));
    expect(filaDoDia([l3], SCRIPTS)[0].resultado).toBe("sem_resposta");
  });
});

describe("Prospecção: janela de silêncio, metas e horário", () => {
  it("sem sugestão de envio entre 21h e 8h nem no domingo", () => {
    expect(emSilencio("2026-11-12T18:30:00-03:00")).toBe(false);
    expect(emSilencio("2026-11-12T21:10:00-03:00")).toBe(true);
    expect(emSilencio("2026-11-13T07:59:00-03:00")).toBe(true);
    expect(emSilencio("2026-11-15T10:00:00-03:00")).toBe(true);
  });
  it("metas do dia mostram quanto falta, sem ranking", () => {
    const m = metasDoDia(base, "sdr-1");
    expect(m.primeiros.meta).toBe(12);
    expect(m.primeiros.faltam).toBe(Math.max(0, 12 - m.primeiros.feito));
    expect(m).not.toHaveProperty("posicao");
  });
  it("horário em que o lead costuma responder", () => {
    const algum = base.map(horarioDeResposta).find(Boolean);
    expect(algum?.periodo).toMatch(/^Costuma responder (de manhã|à tarde|à noite)$/);
  });
});

describe("Conversas: filtro Quentes", () => {
  it("quente tem dois ou mais sinais de compra", () => {
    const q = base.filter(quente);
    expect(q.length).toBeGreaterThan(0);
    for (const l of q) {
      expect(sinaisQuente(l).length).toBeGreaterThanOrEqual(2);
      expect(passaFiltro(l, "quentes")).toBe(true);
      expect(l.nao_contatar).toBe(false);
    }
  });
});
