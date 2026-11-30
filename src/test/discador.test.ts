// Autor: Pedro. Testes do discador (aba Ligações) e da aba Social Seller (reunião de 13/11, itens 18 e 11).
import { describe, expect, it } from "vitest";
import { createElement as h } from "react";
import { renderToString } from "react-dom/server";
import { EQUIPE, REGUA } from "../config";
import type { Evento, Lead } from "../modelo";
import { criarBase } from "../dados";
import { aplicarEvento, hidratar } from "../regras/motor";
import { comEventosNoMeio, eventosLigacaoDemo, ligacoesPorSdr } from "../regras/ligacoes";
import { eventosProvaDemo } from "../regras/provas";
import { aplicarMarcacoes } from "../regras/calls";
import { aplicarSinaisDemo } from "../regras/sinal";
import { aplicarTrocas } from "../regras/trocas";
import { aplicarIndicacoesDemo } from "../regras/indicacao";
import { filaDoDia } from "../regras/prospeccao";
import { followups } from "../regras/metricas";
import { validarAgendamento } from "../regras/agenda-crm";
import * as D from "../regras/discador";
import * as SS from "../regras/social-seller";
import scriptsJson from "../dados/scripts.json";
import { cadenciasIniciais } from "../regras/cadencias";
import type { Script } from "../regras/scripts";
import { Ligacoes } from "../components/Ligacoes";
import { TelaSocialSeller } from "../components/TelaSocialSeller";

const SCRIPTS = scriptsJson as Script[];
/** Mesma base que a App abre (com as camadas da demo). */
const operacional = () =>
  aplicarTrocas(aplicarIndicacoesDemo(aplicarSinaisDemo(aplicarMarcacoes(comEventosNoMeio(criarBase(), [...eventosLigacaoDemo(), ...eventosProvaDemo()]))))).leads;
let n = 0;
const autor = (l: Lead) => {
  const s = EQUIPE.find((e) => e.id === l.sdr_id)!;
  return { id: s.id, nome: s.nome, papel: s.papel };
};
const evento = (l: Lead, tipo: Evento["tipo"], payload: Record<string, any>, texto = "Teste."): Evento => ({
  id: `T-DISC-${++n}`,
  lead_id: l.id,
  tipo,
  em: REGUA.agora,
  canal: tipo === "ligacao" ? "whatsapp" : "sistema",
  direcao: tipo === "ligacao" ? "saida" : "interno",
  autor: autor(l),
  texto,
  ...(tipo === "ligacao" ? { atendida: !!payload.atendida, duracao: payload.duracao || 0 } : {}),
  payload,
});
const trocar = (leads: Lead[], l: Lead) => leads.map((x) => (x.id === l.id ? l : x));
/** HTML do servidor sem os marcadores de texto do React. */
const html = (el: Parameters<typeof renderToString>[0]) => renderToString(el).replace(/<!-- -->/g, "");

describe("Reunião 13/11 · Fase 10: discador", () => {
  const base = operacional();

  it("fila da Lia: cadência de hoje primeiro, depois a base antiga mais quente", () => {
    const f = D.filaDoDiscador(base, SCRIPTS, "sdr-1");
    expect(f.silencio).toBe(false);
    expect(f.itens.map((i) => i.lead.id)).toEqual(["L-0033", "L-0022", "L-0019", "L-0023", "L-0003", "L-0025", "L-0035", "L-0031", "L-0027", "L-0005"]);
    expect(f.itens.slice(0, 4).every((i) => i.lista === "cadencia" && i.dia !== null)).toBe(true);
    expect(f.itens.find((i) => i.lead.id === "L-0003")!.motivo).toBe("Base antiga: follow-up parado");
    expect(f.itens.every((i) => i.lead.sdr_id === "sdr-1" && !i.lead.nao_contatar)).toBe(true);
    // Base antiga sem permissão fica de fora; quem pediu para parar nunca entra.
    expect(f.fora.filter((x) => x.motivo === "sem_permissao")).toHaveLength(15);
    expect(f.fora.filter((x) => x.motivo === "parar").every((x) => x.lead.nao_contatar)).toBe(true);
    expect(D.filaDoDiscador(base, SCRIPTS, "sdr-2").itens.map((i) => i.lead.id)).toEqual(["L-0044", "L-0009"]);
  });

  it("motivos para ficar fora: parar, call marcada, ligação hoje e base sem permissão", () => {
    const l = base.find((x) => x.id === "L-0003")!;
    expect(D.motivoFora(l, "base")).toBeNull();
    expect(D.motivoFora({ ...l, opt_in: false }, "base")).toBe("sem_permissao");
    expect(D.motivoFora({ ...l, opt_in: false }, "cadencia")).toBeNull();
    expect(D.motivoFora({ ...l, nao_contatar: true }, "base")).toBe("parar");
    const ligou = aplicarEvento(l, evento(l, "ligacao", D.payloadDaLigacao({ lead_id: l.id, lista: "base", motivo: "x", dia: null, script_id: null }, "nao_atendeu")));
    expect(D.motivoFora(ligou, "base")).toBe("ligou_hoje");
    expect(D.filaDoDiscador(trocar(base, ligou), SCRIPTS, "sdr-1").itens.some((i) => i.lead.id === "L-0003")).toBe(false);
    const comCall = base.find((x) => x.id === "L-0002")!;
    expect(D.motivoFora(comCall, "cadencia")).toBe("call_marcada");
  });

  it("não liga na janela de silêncio", () => {
    const noite = "2026-11-12T22:00:00-03:00";
    const f = D.filaDoDiscador(base, SCRIPTS, "sdr-1", noite);
    expect(f.silencio).toBe(true);
    expect(() => D.novaSessao(f, "sdr-1")).toThrow(/silêncio/);
  });

  it("desfecho simulado e duração sugerida vêm do arquivo da demo", () => {
    expect(D.desfechoSimulado("L-0003")).toBe("atendeu");
    expect(D.desfechoSimulado("L-0022")).toBe("caixa_postal");
    expect(D.desfechoSimulado("L-0019")).toBe("nao_atendeu");
    expect(D.duracaoSugerida("L-0003")).toBe(7);
    expect(D.duracaoSugerida("L-0019")).toBe(5);
  });

  it("sessão: liga sem parar até alguém atender; agendou espera a call; o resto segue", () => {
    const f = D.filaDoDiscador(base, SCRIPTS, "sdr-1");
    let s = D.novaSessao(f, "sdr-1");
    expect(s.estado).toBe("discando");
    s = D.tocar(s, "nao_atendeu");
    s = D.tocar(s, "caixa_postal");
    expect(s).toMatchObject({ estado: "discando", pos: 2 });
    s = D.tocar(s, "atendeu");
    expect(s).toMatchObject({ estado: "em_ligacao", pos: 2 });
    expect(D.encerrar(s).estado).toBe("em_ligacao");
    expect(() => D.concluirAtendida(s, "nao_atendeu")).toThrow(/agendou, conversou ou sem interesse/);
    const agendou = D.concluirAtendida(s, "agendou");
    expect(agendou).toMatchObject({ estado: "pausado", pos: 3 });
    expect(D.continuar(agendou).estado).toBe("discando");
    const conversou = D.concluirAtendida(s, "conversou");
    expect(conversou.estado).toBe("discando");
    expect(D.resumoSessao(agendou)).toMatchObject({ discadas: 3, atendidas: 1, naoAtendeu: 1, caixaPostal: 1, agendou: 1, restantes: 7 });
    expect(D.pausar(D.continuar(agendou)).estado).toBe("pausado");
    expect(D.encerrar(agendou).estado).toBe("fim");
    // Só a cadência: quatro chamadas e fim.
    let c = D.novaSessao(f, "sdr-1", "cadencia");
    for (let i = 0; i < 4; i++) c = D.tocar(c, "nao_atendeu");
    expect(c.estado).toBe("fim");
    expect(() => D.novaSessao({ ...f, itens: [] }, "sdr-1")).toThrow(/Nenhuma ligação/);
  });

  it("registro integrado: cada chamada entra no histórico, conta no painel e fecha o passo da cadência", () => {
    let leads = base;
    const f = D.filaDoDiscador(leads, SCRIPTS, "sdr-1");
    let s = D.novaSessao(f, "sdr-1");
    while (s.estado !== "fim") {
      const p = D.chamadaAtual(s)!;
      const l = leads.find((x) => x.id === p.lead_id)!;
      const d = D.desfechoSimulado(p.lead_id);
      if (d === "atendeu") {
        const resultado = p.lead_id === "L-0003" ? "agendou" : "conversou";
        leads = trocar(leads, aplicarEvento(l, evento(l, "ligacao", D.payloadDaLigacao(p, resultado, D.duracaoSugerida(l.id)))));
        s = D.continuar(D.concluirAtendida(D.tocar(s, d), resultado));
      } else {
        leads = trocar(leads, aplicarEvento(l, evento(l, "ligacao", D.payloadDaLigacao(p, d), D.textoAutomatico(d))));
        s = D.tocar(s, d);
      }
    }
    expect(D.resumoSessao(s)).toMatchObject({ discadas: 10, atendidas: 2, naoAtendeu: 6, caixaPostal: 2, agendou: 1, restantes: 0 });
    const [antes] = ligacoesPorSdr(base, ["sdr-1"]);
    const [depois] = ligacoesPorSdr(leads, ["sdr-1"]);
    expect(depois.ligacoes - antes.ligacoes).toBe(10);
    expect(depois.atendidas - antes.atendidas).toBe(2);
    expect(D.hojeDaSdr(leads, "sdr-1")).toMatchObject({ discador: 10, atendidas: 2, agendou: 1 });
    // A ligação D2 do Pietro conta como o follow-up feito e sai pendente da fila do dia.
    const pietro = leads.find((x) => x.id === "L-0019")!;
    expect(followups(pietro).find((x) => x.dia === 2)!.feito).toBe(true);
    expect(filaDoDia(leads, SCRIPTS).find((x) => x.lead.id === "L-0019")).toMatchObject({ feito: true, canal: "ligacao" });
    // Base antiga não marca passo de cadência.
    expect(leads.find((x) => x.id === "L-0003")!.eventos.at(-1)!.payload).toMatchObject({ resultado: "agendou", discador: true, lista: "base", duracao: 420 });
    expect(leads.find((x) => x.id === "L-0003")!.eventos.at(-1)!.payload!.fila).toBeUndefined();
    // Uma ligação por dia: a próxima sessão não tem ninguém.
    expect(D.filaDoDiscador(leads, SCRIPTS, "sdr-1").itens).toHaveLength(0);
  });

  it("quem pede para parar na ligação vai para Não contatar e sai de todas as filas", () => {
    const l = base.find((x) => x.id === "L-0031")!;
    const p: D.PosicaoFila = { lead_id: l.id, lista: "base", motivo: "Base antiga", dia: null, script_id: null };
    const d1 = aplicarEvento(l, evento(l, "ligacao", D.payloadDaLigacao(p, "sem_interesse", 2)));
    const d2 = aplicarEvento(d1, evento(d1, "opt_out", { origem: "ligacao", discador: true }));
    expect(d2.nao_contatar).toBe(true);
    expect(d2.etapa).toBe("nao_contatar");
    const leads = trocar(base, d2);
    expect(D.filaDoDiscador(leads, SCRIPTS, "sdr-1").fora.find((x) => x.lead.id === l.id)?.motivo).toBe("parar");
    expect(() => aplicarEvento(d2, { ...evento(d2, "ligacao", D.payloadDaLigacao(p, "nao_atendeu")), id: "T-DISC-depois" })).toThrow(/pediu para parar/);
  });

  it("ficha de quem atende: o que contou, o que falta do BANT, objeção, prova, roteiro e horários", () => {
    const cecilia = D.fichaDaLigacao(base.find((x) => x.id === "L-0003")!, base, SCRIPTS);
    expect(cecilia.dor).toMatch(/Só faço SUS e plantão/);
    expect(cecilia.respostas.map((r) => r.rotulo)).toEqual(["Como está a semana?", "Faturamento mensal", "Quando quer mudar?"]);
    expect(cecilia.faltam).toEqual(["orçamento", "quem decide", "prazo"]);
    expect(cecilia.objecoes).toEqual([{ texto: "Tá, eu queria entender as opções. Nunca fiz mentoria, tenho medo.", tratada: false }]);
    expect(cecilia.resposta).toBeNull();
    // Prova da ginecologia sem autorização não sai: vai a geral.
    expect(cecilia.prova).toMatchObject({ id: "PV-05", especialidade: "Todas" });
    expect(cecilia.roteiro!.script.id).toBe("s-ligacao-inicial");
    expect(cecilia.roteiro!.linhas[0]).toBe("1. Apresente-se: “Oi, Cecília, aqui é a Lia, do MDR. Tem dois minutos?”");
    expect(cecilia.roteiro!.linhas).toHaveLength(7);
    expect(cecilia.esperaMin).toBeGreaterThan(24 * 60);
    expect(cecilia.horarios).toHaveLength(3);
    for (const hr of cecilia.horarios) expect(validarAgendamento(base, hr).ok).toBe(true);
    const quesia = D.fichaDaLigacao(base.find((x) => x.id === "L-0044")!, base, SCRIPTS);
    expect(quesia.faltam).toEqual([]);
    expect(quesia.proximo).toBe("Confirmar o horário da call");
    expect(quesia.roteiro!.linhas[0]).toMatch(/Oi, Quésia, aqui é a Nina/);
    expect(D.fichaDaLigacao(base.find((x) => x.id === "L-0009")!, base, SCRIPTS).decisor).toBe("o cônjuge");
  });

  it("tela: discador pronto, ficha de quem atende e ligações de hoje", () => {
    const acoes = { iniciar() {}, registrar: () => true, salvarAtendida: () => true, agendar() {}, parar: () => true, abrir() {}, desfazerSessao() {} };
    const props = { leads: base, scripts: SCRIPTS, cadencias: cadenciasIniciais(), setSessao() {}, sdr: "sdr-1", setSdr() {}, acoes, avisar() {} };
    const pronta = html(h(Ligacoes, { ...props, sessao: null }));
    for (const id of ["tela-ligacoes", "discador", "discador-iniciar", "discador-fila", "discador-fora", "ligacoes-de-hoje", "ligacoes-hoje-sdr-1"]) expect(pronta).toContain(`data-testid="${id}"`);
    expect(pronta).toContain("Discador da Lia");
    expect(pronta).toContain("Tudo (10)");
    expect(pronta).toContain("Cadência de hoje (4)");
    const f = D.filaDoDiscador(base, SCRIPTS, "sdr-1");
    let s = D.novaSessao(f, "sdr-1");
    for (let i = 0; i < 4; i++) s = D.tocar(s, "nao_atendeu");
    s = D.tocar(s, "atendeu");
    const emLigacao = html(h(Ligacoes, { ...props, sessao: s }));
    for (const id of ["em-ligacao", "ficha-dor", "ficha-bant", "ficha-objecoes", "ficha-prova", "ficha-roteiro", "ficha-agenda", "discador-resultado", "discador-salvar", "discador-parar"])
      expect(emLigacao).toContain(`data-testid="${id}"`);
    expect(emLigacao).toContain("Cecília Nuvem");
    expect(emLigacao).not.toContain('data-testid="discador-iniciar"');
  });
});

describe("Reunião 13/11 · Fase 10: aba Social Seller", () => {
  const base = operacional();

  it("funil do Direct da semana por etapa, com lead e call vindos do CRM", () => {
    const f = SS.funilSocial(SS.ABORDAGENS, base);
    expect(f.map((c) => [c.id, c.cards.length])).toEqual([
      ["sem_resposta", 114],
      ["respondeu", 26],
      ["conversa", 22],
      ["lead", 2],
      ["call", 1],
    ]);
    expect(f.reduce((s, c) => s + c.cards.length, 0)).toBe(SS.ABORDAGENS.length);
    expect(f[4].cards[0].lead!.id).toBe("L-0002");
    expect(f[1].cards.filter((c) => c.paradoHoras !== null)).toHaveLength(23);
    expect(f[2].cards.filter((c) => c.paradoHoras !== null)).toHaveLength(16);
    expect(f[0].cards.every((c) => c.paradoHoras === null)).toBe(true);
    // Mais recente primeiro.
    expect(f[2].cards[0].a.id).toBe("AB-162");
  });

  it("nome e especialidade pelo @ fictício", () => {
    expect(SS.nomeDoPerfil("dra.marina.brisamar.gine")).toBe("Marina Brisamar");
    expect(SS.nomeDoPerfil("dr.fabio.luzverde.cardio")).toBe("Fabio Luzverde");
    expect(SS.nomeDoPerfil("nilo.brisalva.med")).toBe("Nilo Brisalva");
    expect(SS.especialidadeDoPerfil("dra.marina.brisamar.gine")).toEqual({ especialidade: "Ginecologia e obstetrícia", area: "Ginecologia e obstetrícia" });
    expect(SS.especialidadeDoPerfil("dr.fabio.luzverde.cardio")).toEqual({ especialidade: "Outra especialidade", area: "Outra (cardiologia)" });
  });

  it("a Social Seller registra o que acontece no Direct, uma etapa por vez", () => {
    const a = SS.ABORDAGENS.find((x) => x.id === "AB-160")!;
    expect(a.resultado).toBe("sem_resposta");
    const resp = SS.avancarAbordagem(a, "respondeu");
    expect(resp).toMatchObject({ resultado: "respondeu", atualizada_em: REGUA.agora });
    expect(() => SS.avancarAbordagem(a, "conversa")).toThrow(/uma etapa por vez/);
    expect(SS.avancarAbordagem(resp, "conversa").resultado).toBe("conversa");
    expect(() => SS.avancarAbordagem(SS.ABORDAGENS.find((x) => x.id === "AB-L02")!, "conversa")).toThrow(/Já virou lead/);
    // Quem respondeu agora não aparece parado.
    const parado = SS.ABORDAGENS.find((x) => x.resultado === "respondeu" && x.em < "2026-11-10")!;
    const lista = SS.ABORDAGENS.map((x) => (x.id === parado.id ? SS.avancarAbordagem(parado, "conversa") : x));
    expect(SS.funilSocial(lista, base)[2].cards.find((c) => c.a.id === parado.id)!.paradoHoras).toBeNull();
  });

  it("quem está em conversa preenche o formulário pelo link dela e vira lead da SDR com mais folga", () => {
    const a = SS.ABORDAGENS.find((x) => x.id === "AB-162")!;
    expect(() => SS.passarParaSdr(SS.ABORDAGENS.find((x) => x.id === "AB-160")!, base)).toThrow(/em conversa/);
    const { seed, abordagem } = SS.passarParaSdr(a, base);
    expect(seed).toMatchObject({
      id: "SS-AB-162",
      nome: "Marina Brisamar",
      especialidade: "Ginecologia e obstetrícia",
      origem: "Instagram orgânico",
      sub_origem: "Direct social seller",
      ref: "ss_duda",
      instagram: "dra.marina.brisamar.gine",
      sdr_id: SS.sdrComMaisFolga(base),
      created_at: REGUA.agora,
    });
    expect(seed.email).toMatch(/@example\.invalid$/);
    const lead = hidratar(seed);
    expect(lead.etapa).toBe("novo");
    expect(abordagem).toMatchObject({ lead_id: "SS-AB-162", atualizada_em: REGUA.agora });
    const leads = [...base, lead];
    expect(SS.resultadoFinal(abordagem, leads)).toBe("lead");
    expect(() => SS.passarParaSdr(a, leads)).toThrow(/já é lead/);
    // A SDR marca a call: o card vai para Call marcada.
    const comCall = aplicarEvento(lead, {
      ...evento(lead, "agenda", { call_id: "demo-call-ss", inicio: "2026-11-13T11:00:00-03:00", decisor: "sozinho", decisor_confirmado: true }),
      canal: "agenda",
    });
    expect(SS.resultadoFinal(abordagem, trocar(leads, comCall))).toBe("call");
    const resumo = SS.resumoSocialSeller(
      SS.ABORDAGENS.map((x) => (x.id === a.id ? abordagem : x)),
      leads,
      SCRIPTS,
    );
    expect(resumo.leads).toBe(SS.resumoSocialSeller(SS.ABORDAGENS, base, SCRIPTS).leads + 1);
  });

  it("tela: meta do dia, funil, parados, passagens, ritmo e o roteiro", () => {
    const tela = html(
      h(TelaSocialSeller, { leads: base, scripts: SCRIPTS, abordagens: SS.ABORDAGENS, registrar() {}, avancar() {}, passar() {}, criarScript() {}, abrir() {} }),
    );
    for (const id of [
      "tela-social-seller",
      "social-meta",
      "social-parados",
      "social-funil",
      "social-coluna-sem_resposta",
      "social-coluna-call",
      "social-card-AB-162",
      "social-passagens",
      "social-passou-AB-L02",
      "social-ritmo",
      "social-roteiro",
      "social-form",
      "social-abordagens",
    ])
      expect(tela).toContain(`data-testid="${id}"`);
    expect(tela).toContain("22 de 30 abordagens hoje");
    expect(tela).toContain("39 perfis sem movimento");
  });
});
