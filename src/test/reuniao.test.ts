// Autor: Pedro. Testes dos ajustes da reunião de 13/11 (CRM comercial).
import { describe, expect, it } from "vitest";
import { REGUA } from "../config";
import type { Evento, Lead, SeedLead } from "../modelo";
import { aplicarEvento, iniciarLead } from "../regras/motor";
import { diasSemContatoSdr, parado, semContatoSdr } from "../regras/metricas";
import { passaFiltro } from "../regras/inbox";
import { aplicarTrocas, capacidades, desfazerTroca, eventoTroca, followupsSemResposta, trocasDevidas, trocasFeitas } from "../regras/trocas";
import { followups } from "../regras/metricas";
import { filaDoDia } from "../regras/prospeccao";
import scriptsJson from "../dados/scripts.json";
import type { Script } from "../regras/scripts";

export const SDR1 = { id: "sdr-1", nome: "Lia Venturi", papel: "sdr" as const };
export const SDR2 = { id: "sdr-2", nome: "Nina Valença", papel: "sdr" as const };
export const SISTEMA = { id: "sistema", nome: "Sistema", papel: "sistema" as const };

let seq = 0;
export function semente(over: Partial<SeedLead> = {}): SeedLead {
  return {
    id: over.id || `T-${++seq}`,
    nome: "Teste Lead",
    especialidade: "Pediatria",
    cidade: "Porto Brisa",
    origem: "Tráfego",
    sdr_id: "sdr-1",
    telefone: "+55 00 90000-0000",
    email: "teste@example.invalid",
    created_at: "2026-11-01T09:00:00-03:00",
    funil: "principal",
    eventos: [],
    ...over,
  };
}
export function ev(l: Lead, tipo: Evento["tipo"], em: string, extra: Partial<Evento> = {}): Evento {
  return {
    id: `${l.id}-${tipo}-${++seq}`,
    lead_id: l.id,
    tipo,
    em,
    canal: "whatsapp",
    direcao: ["mensagem", "ligacao", "audio"].includes(tipo) ? "saida" : "interno",
    autor: l.sdr_id === "sdr-2" ? SDR2 : SDR1,
    texto: "Registro de teste.",
    ...extra,
  };
}
export const doLeadEv = (l: Lead, em: string): Evento =>
  ev(l, "mensagem", em, { direcao: "entrada", autor: { id: l.id, nome: l.nome, papel: "lead" }, texto: "Oi, vi agora." });
export const novoLead = (over: Partial<SeedLead> = {}) => {
  const s = semente(over);
  const l = iniciarLead(s);
  return aplicarEvento(l, ev(l, "entrada", s.created_at, { autor: SISTEMA, canal: "sistema", texto: "Entrada." }));
};

describe("Reunião 13/11 · Fase 1: régua", () => {
  it("régua com os valores decididos e propostos", () => {
    expect(REGUA.paradoHoras).toBe(24);
    expect(REGUA.semContatoDias).toBe(7);
    expect(REGUA.troca).toMatchObject({ followupsSemResposta: 8, diasSemContato: 7 });
    expect(REGUA.expediente).toEqual({ inicio: 8, fim: 17, dias: [1, 2, 3, 4, 5] });
    expect(REGUA.foraDoHorario).toMatchObject({ assumirMin: 3, contatoMin: 2 });
    expect(REGUA.metasDia?.fimExpediente).toBe(17);
    expect(REGUA.cadencia).toEqual([1, 2, 3, 5, 7, 9, 11, 14]);
  });
  it("parado passa a ser mais de 24 h sem contato", () => {
    const lead = novoLead({ id: "P-2", created_at: "2026-11-11T09:00:00-03:00" });
    const contatado = aplicarEvento(lead, ev(lead, "mensagem", "2026-11-11T10:00:00-03:00"));
    expect(parado(contatado)).toBe(true); // 32 h e meia sem contato
    const recente = aplicarEvento(lead, ev(lead, "mensagem", "2026-11-12T08:00:00-03:00"));
    expect(parado(recente)).toBe(false); // 10 h e meia
  });
});

describe("Reunião 13/11 · Fase 1: 7 dias sem chamar", () => {
  it("conta do último contato da SDR, mesmo se o lead escreveu depois", () => {
    const l0 = novoLead({ id: "S-1", created_at: "2026-11-02T09:00:00-03:00" });
    const l1 = aplicarEvento(l0, ev(l0, "mensagem", "2026-11-04T10:00:00-03:00"));
    const l2 = aplicarEvento(l1, doLeadEv(l1, "2026-11-10T10:00:00-03:00"));
    expect(Math.floor(diasSemContatoSdr(l2)!)).toBe(8);
    expect(semContatoSdr(l2)).toBe(true);
    expect(passaFiltro(l2, "sem_contato")).toBe(true);
  });
  it("lead que a SDR chamou há 3 dias não entra", () => {
    const l0 = novoLead({ id: "S-2", created_at: "2026-11-02T09:00:00-03:00" });
    const l1 = aplicarEvento(l0, ev(l0, "mensagem", "2026-11-09T18:00:00-03:00"));
    expect(semContatoSdr(l1)).toBe(false);
  });
  it("lead que nunca foi chamado conta da entrada", () => {
    const l0 = novoLead({ id: "S-3", created_at: "2026-11-03T09:00:00-03:00" });
    expect(semContatoSdr(l0)).toBe(true);
    const novo = novoLead({ id: "S-4", created_at: "2026-11-12T09:00:00-03:00" });
    expect(semContatoSdr(novo)).toBe(false);
  });
  it("não contatar e lead encerrado ficam fora", () => {
    const l0 = novoLead({ id: "S-5", created_at: "2026-11-02T09:00:00-03:00" });
    const parou = aplicarEvento(l0, ev(l0, "opt_out", "2026-11-03T09:00:00-03:00", { direcao: "entrada", autor: { id: l0.id, nome: l0.nome, papel: "lead" }, texto: "Pare." }));
    expect(semContatoSdr(parou)).toBe(false);
    expect(diasSemContatoSdr(parou)).toBeNull();
  });
});

/* ---------------- Fase 2: troca automática de SDR ---------------- */
const SCRIPTS = scriptsJson as Script[];
const DIAS = [1, 2, 3, 5, 7, 9, 11, 14];
/** Lead da Lia com primeiro contato em `inicio` e N follow-ups da cadência, sem resposta. */
function comFollowups(id: string, inicio: string, n: number) {
  let l = novoLead({ id, created_at: inicio });
  l = aplicarEvento(l, ev(l, "mensagem", inicio));
  for (const d of DIAS.slice(0, n)) {
    const em = new Date(new Date(inicio).getTime() + d * 86400000).toISOString();
    l = aplicarEvento(l, ev(l, "mensagem", em, { payload: { followup_dia: d, fila: true } }));
  }
  return l;
}
describe("Reunião 13/11 · Fase 2: troca de SDR", () => {
  it("7 dias sem chamar depois da vigência: troca para a outra SDR", () => {
    let l = novoLead({ id: "TR-1", created_at: "2026-11-03T09:00:00-03:00" });
    l = aplicarEvento(l, ev(l, "mensagem", "2026-11-05T10:00:00-03:00"));
    const { trocas, acumulo } = trocasDevidas([l]);
    expect(acumulo).toHaveLength(0);
    expect(trocas).toHaveLength(1);
    expect(trocas[0]).toMatchObject({ de: "sdr-1", para: "sdr-2", motivo: "sem_contato", quantidade: 7, banco: false });
    const depois = aplicarTrocas([l]).leads[0];
    expect(depois.sdr_id).toBe("sdr-2");
    expect(depois.eventos.at(-1)?.texto).toBe("Lead passou da Lia para a Nina: 7 dias sem a SDR chamar.");
    expect(trocasDevidas([depois]).trocas).toHaveLength(0);
  });
  it("atrasado antes da regra vira acúmulo; o gestor redistribui de uma vez", () => {
    let l = novoLead({ id: "TR-2", created_at: "2026-11-01T09:00:00-03:00" });
    l = aplicarEvento(l, ev(l, "mensagem", "2026-11-02T10:00:00-03:00"));
    const r = trocasDevidas([l]);
    expect(r.trocas).toHaveLength(0);
    expect(r.acumulo).toHaveLength(1);
    const lote = aplicarTrocas([l], REGUA.agora, REGUA, new Set(), true);
    expect(lote.trocas).toHaveLength(1);
    expect(lote.leads[0].sdr_id).toBe("sdr-2");
  });
  it("8 follow-ups sem resposta: troca no dia seguinte ao 8º", () => {
    const l = comFollowups("TR-3", "2026-10-29T09:00:00-03:00", 8);
    expect(followupsSemResposta(l).quantidade).toBe(8);
    const hoje = trocasDevidas([l]);
    expect(hoje.trocas).toHaveLength(0);
    expect(hoje.agendadas).toHaveLength(1);
    const amanha = trocasDevidas([l], "2026-11-13T10:00:00-03:00");
    expect(amanha.trocas[0]).toMatchObject({ motivo: "followups", quantidade: 8, para: "sdr-2" });
  });
  it("resposta do lead zera a contagem", () => {
    let l = comFollowups("TR-4", "2026-10-29T09:00:00-03:00", 7);
    l = aplicarEvento(l, doLeadEv(l, "2026-11-11T09:00:00-03:00"));
    expect(followupsSemResposta(l).quantidade).toBe(0);
    expect(trocasDevidas([l], "2026-11-13T10:00:00-03:00").trocas).toHaveLength(0);
  });
  it("troca uma vez só: na segunda vez por follow-ups vai para o Banco", () => {
    let l = novoLead({ id: "TR-5", created_at: "2026-10-20T09:00:00-03:00" });
    l = aplicarEvento(l, ev(l, "mensagem", "2026-10-20T10:00:00-03:00"));
    l = aplicarEvento(l, eventoTroca({ lead: l, de: "sdr-1", para: "sdr-2", motivo: "sem_contato", desde: "2026-10-27T10:00:00-03:00", quantidade: 7, banco: false }, "2026-10-28T09:00:00-03:00"));
    expect(l.sdr_id).toBe("sdr-2");
    // A Nina retoma e faz os 8 follow-ups sem resposta.
    l = aplicarEvento(l, ev(l, "mensagem", "2026-10-28T10:00:00-03:00", { autor: SDR2 }));
    for (const d of DIAS) {
      const em = new Date(new Date("2026-10-28T09:00:00-03:00").getTime() + d * 86400000 + 3600000).toISOString();
      l = aplicarEvento(l, ev(l, "mensagem", em, { autor: SDR2, payload: { followup_dia: d } }));
    }
    const r = trocasDevidas([l], "2026-11-12T18:00:00-03:00");
    expect(r.trocas[0]).toMatchObject({ banco: true, para: null });
    const fim = aplicarTrocas([l], "2026-11-12T18:00:00-03:00").leads[0];
    expect(fim.etapa).toBe("banco");
    expect(trocasFeitas(fim)).toHaveLength(1);
  });
  it("segunda vez sem chamar: o gestor decide", () => {
    let l = novoLead({ id: "TR-6", created_at: "2026-10-20T09:00:00-03:00" });
    l = aplicarEvento(l, ev(l, "mensagem", "2026-10-20T10:00:00-03:00"));
    l = aplicarEvento(l, eventoTroca({ lead: l, de: "sdr-1", para: "sdr-2", motivo: "sem_contato", desde: "2026-10-27T10:00:00-03:00", quantidade: 7, banco: false }, "2026-11-04T09:00:00-03:00"));
    const r = trocasDevidas([l]);
    expect(r.trocas).toHaveLength(0);
    expect(r.decisoes).toHaveLength(1);
  });
  it("não contatar e call futura ficam fora", () => {
    let l = novoLead({ id: "TR-7", created_at: "2026-11-03T09:00:00-03:00" });
    l = aplicarEvento(l, ev(l, "mensagem", "2026-11-05T10:00:00-03:00"));
    const parou = aplicarEvento(l, ev(l, "opt_out", "2026-11-06T10:00:00-03:00", { direcao: "entrada", autor: { id: l.id, nome: l.nome, papel: "lead" }, texto: "Pare." }));
    expect(trocasDevidas([parou]).trocas).toHaveLength(0);
    const marcada = aplicarEvento(l, ev(l, "agenda", "2026-11-05T11:00:00-03:00", { payload: { call_id: "C-TR7", inicio: "2026-11-14T10:00:00-03:00" } }));
    expect(trocasDevidas([marcada]).trocas).toHaveLength(0);
  });
  it("destino respeita a capacidade: sem folga, o gestor decide", () => {
    let l = novoLead({ id: "TR-8", created_at: "2026-11-03T09:00:00-03:00" });
    l = aplicarEvento(l, ev(l, "mensagem", "2026-11-05T10:00:00-03:00"));
    const cheia = { ...REGUA, capacidade: { padrao: 60, "sdr-2": 0 } };
    const r = trocasDevidas([l], REGUA.agora, cheia);
    expect(r.trocas).toHaveLength(0);
    expect(r.decisoes).toHaveLength(1);
    expect(capacidades([l]).find((c) => c.sdr === "sdr-1")).toMatchObject({ carga: 1, capacidade: 60 });
  });
  it("manter com a SDR anterior desfaz a troca", () => {
    let l = novoLead({ id: "TR-9", created_at: "2026-11-03T09:00:00-03:00" });
    l = aplicarEvento(l, ev(l, "mensagem", "2026-11-05T10:00:00-03:00"));
    const trocado = aplicarTrocas([l]).leads[0];
    const volta = desfazerTroca(trocado);
    expect(volta.sdr_id).toBe("sdr-1");
    expect(volta.eventos.some((e) => e.tipo === "troca_sdr")).toBe(false);
    expect(trocasDevidas([volta], REGUA.agora, REGUA, new Set(["TR-9"])).trocas).toHaveLength(0);
  });
  it("depois da troca, a cadência recomeça e a fila da nova SDR abre com a retomada", () => {
    let l = novoLead({ id: "TR-10", created_at: "2026-11-03T09:00:00-03:00" });
    l = aplicarEvento(l, ev(l, "mensagem", "2026-11-05T10:00:00-03:00"));
    const t = aplicarTrocas([l]).leads[0];
    expect(followups(t).some((x) => x.devido)).toBe(false);
    const fila = filaDoDia([t], SCRIPTS);
    expect(fila[0]).toMatchObject({ tipo: "abertura", nome: "Retomada: veio da Lia", script_id: "s-reengajamento-banco" });
    expect(fila[0].retomada?.de).toBe("sdr-1");
  });
  it("só o sistema ou o gestor trocam a SDR; o fim da cadência com troca pendente não vai para o Banco", () => {
    const l = comFollowups("TR-11", "2026-10-29T09:00:00-03:00", 7);
    expect(() => aplicarEvento(l, ev(l, "troca_sdr", "2026-11-12T10:00:00-03:00", { payload: { de: "sdr-1", para: "sdr-2" } }))).toThrow(/sistema ou pelo gestor/);
    const fim = aplicarEvento(l, ev(l, "cadencia", "2026-11-12T10:00:00-03:00", { payload: { dia: 14, followup_dia: 14, sem_resposta: true, fim_cadencia: true, troca_pendente: true } }));
    expect(fim.etapa).not.toBe("banco");
    const semTroca = aplicarEvento(l, ev(l, "cadencia", "2026-11-12T10:00:00-03:00", { payload: { dia: 14, followup_dia: 14, sem_resposta: true, fim_cadencia: true } }));
    expect(semTroca.etapa).toBe("banco");
  });
});

/* ---------------- Fase 3: SLA e plantão ---------------- */
import { criarBase } from "../dados";
import { estadoPlantao, periodo, plantao, resumoPlantao, slaPrimeiraResposta } from "../regras/plantao";

describe("Reunião 13/11 · Fase 3: SLA de 5 min e plantão 3 + 2", () => {
  it("período: expediente até 17h, plantão depois e no sábado, silêncio à noite e no domingo", () => {
    expect(periodo("2026-11-12T10:00:00-03:00")).toBe("comercial");
    expect(periodo("2026-11-12T16:59:00-03:00")).toBe("comercial");
    expect(periodo("2026-11-12T17:00:00-03:00")).toBe("plantao");
    expect(periodo("2026-11-12T18:30:00-03:00")).toBe("plantao");
    expect(periodo("2026-11-12T22:00:00-03:00")).toBe("silencio");
    expect(periodo("2026-11-14T10:00:00-03:00")).toBe("plantao");
    expect(periodo("2026-11-15T10:00:00-03:00")).toBe("silencio");
  });
  it("cronômetro do lead novo: aviso aos 3 min e estouro depois dos 5", () => {
    expect(slaPrimeiraResposta("2026-11-12T18:28:00-03:00")).toMatchObject({ minutos: 2, estado: "no_prazo", texto: "faltam 3 min" });
    expect(slaPrimeiraResposta("2026-11-12T18:26:00-03:00")).toMatchObject({ estado: "aviso", texto: "faltam 1 min" });
    expect(slaPrimeiraResposta("2026-11-12T18:23:00-03:00")).toMatchObject({ estado: "estourou", texto: "estourou há 2 min" });
  });
  it("na demo, o Caetano já passou por todas e pela Nina, e agora está oferecido à Lia", () => {
    const base = criarBase();
    const caetano = estadoPlantao(base.find((l) => l.id === "L-0062")!, base)!;
    expect(caetano.estado).toBe("aguardando");
    expect(caetano.oferecidoA).toEqual(["sdr-1"]);
    expect(caetano.restanteMin).toBe(2);
    expect(caetano.passos.map((p) => p.texto).join(" ")).toMatch(/Ninguém assumiu em 3 min: oferecido à Nina\. Nina não assumiu em 3 min: oferecido à Lia\./);
    const barbara = estadoPlantao(base.find((l) => l.id === "L-0061")!, base)!;
    expect(barbara).toMatchObject({ estado: "aguardando", oferecidoA: ["sdr-1", "sdr-2"], restanteMin: 0 });
    expect(plantao(base).map((p) => p.lead.id)).toEqual(["L-0062", "L-0061"]);
  });
  it("assumir e chamar em 2 min: atendido; quem assumiu vira dona", () => {
    const base = criarBase();
    const b0 = base.find((l) => l.id === "L-0061")!;
    const b1 = aplicarEvento(b0, ev(b0, "plantao", "2026-11-12T18:29:00-03:00", { autor: SDR2, payload: { acao: "assumiu" } }));
    expect(b1.sdr_id).toBe("sdr-2");
    expect(estadoPlantao(b1, base)).toMatchObject({ estado: "assumido", responsavel: "sdr-2", restanteMin: 1 });
    const b2 = aplicarEvento(b1, ev(b1, "mensagem", "2026-11-12T18:30:00-03:00", { autor: SDR2 }));
    expect(estadoPlantao(b2, base)?.estado).toBe("atendido");
  });
  it("assumiu e não chamou em 2 min: vai para a próxima SDR", () => {
    const base = criarBase();
    const b0 = base.find((l) => l.id === "L-0062")!;
    const b1 = aplicarEvento(b0, ev(b0, "plantao", "2026-11-12T18:24:00-03:00", { autor: SDR1, payload: { acao: "assumiu" } }));
    const e = estadoPlantao(b1, base)!;
    // Lia assumiu às 18:24 e não chamou até 18:26; Nina não assumiu até 18:29: às 18:30, fila da manhã.
    expect(e.estado).toBe("fila_manha");
    expect(e.passos.map((p) => p.texto).join(" ")).toMatch(/Lia não chamou em 2 min: oferecido à Nina/);
    const cedo = estadoPlantao(b1, base, "2026-11-12T18:27:00-03:00")!;
    expect(cedo).toMatchObject({ estado: "aguardando", oferecidoA: ["sdr-2"] });
  });
  it("lead do expediente não entra no plantão; só a SDR assume", () => {
    const l = novoLead({ id: "PL-1", created_at: "2026-11-12T10:00:00-03:00" });
    expect(estadoPlantao(l)).toBeNull();
    const base = criarBase();
    const b0 = base.find((x) => x.id === "L-0061")!;
    expect(() => aplicarEvento(b0, ev(b0, "plantao", "2026-11-12T18:29:00-03:00", { autor: SISTEMA, payload: { acao: "assumiu" } }))).toThrow(/SDR/);
    expect(resumoPlantao(base)).toMatchObject({ abertos: 2, redistribuidos: 1 });
  });
});

/* ---------------- Fase 4: agenda do CRM, funil e calls ---------------- */
import { conflito, dentroDoAtendimento, horariosLivres, semanaDoCloser, validarAgendamento } from "../regras/agenda-crm";
import { sugerirReagendar } from "../regras/agenda";
import { aguardandoAgendamento, agendado } from "../regras/inbox";
import { aplicarMarcacoes, callsParaMarcar, callsSemResultado, marcacoesAutomaticas, resultadoDaCall, resumoCalls } from "../regras/calls";

describe("Reunião 13/11 · Fase 4: agenda do CRM sem conflito", () => {
  const base = criarBase();
  it("não deixa marcar em cima de outra call e sugere horários livres", () => {
    // Breno Luzmar tem call sexta 13/11 às 10:00.
    const v = validarAgendamento(base, "2026-11-13T10:30:00-03:00");
    expect(v.ok).toBe(false);
    if (!v.ok) {
      expect(v.motivo).toMatch(/Breno Luzmar/);
      expect(v.livres).toHaveLength(3);
      for (const h of v.livres) expect(conflito(base, h)).toBeNull();
    }
    expect(validarAgendamento(base, "2026-11-13T11:00:00-03:00").ok).toBe(true);
  });
  it("fora da janela do closer ou fora do dia de call não vale", () => {
    expect(dentroDoAtendimento("2026-11-13T12:30:00-03:00")).toBe(false);
    expect(dentroDoAtendimento("2026-11-14T10:00:00-03:00")).toBe(false);
    expect(dentroDoAtendimento("2026-11-16T09:00:00-03:00")).toBe(true);
    expect(validarAgendamento(base, "2026-11-14T10:00:00-03:00").ok).toBe(false);
  });
  it("horários livres começam depois do relógio e pulam as calls marcadas", () => {
    const livres = horariosLivres(base, REGUA.agora, 5);
    expect(livres.every((h) => new Date(h).getTime() > new Date(REGUA.agora).getTime())).toBe(true);
    expect(livres).not.toContain(new Date("2026-11-13T10:00:00-03:00").toISOString());
    const semana = semanaDoCloser(base);
    expect(semana.every((d) => !["sáb.", "dom."].some((x) => d.nome.startsWith(x)))).toBe(true);
    expect(semana.flatMap((d) => d.slots).some((s) => s.ocupado?.lead.nome === "Breno Luzmar")).toBe(true);
  });
  it("o reagendar sugere horário livre na agenda do CRM", () => {
    const silvia = base.find((l) => l.id === "L-0046")!;
    const s = sugerirReagendar(silvia, REGUA.agora, base)!;
    expect(validarAgendamento(base, s.novoInicio, undefined, REGUA, [s.call.id]).ok).toBe(true);
  });
});

describe("Reunião 13/11 · Fase 4: filtros de agendamento", () => {
  const base = criarBase();
  it("Agendados: call futura marcada", () => {
    const ag = base.filter((l) => agendado(l));
    expect(ag.map((l) => l.id).sort()).toEqual(["L-0002", "L-0004", "L-0046"]);
  });
  it("Aguardando agendamento: qualificado sem call e quem precisa remarcar", () => {
    const ids = base.filter((l) => aguardandoAgendamento(l)).map((l) => l.id);
    expect(ids).toContain("L-0046"); // pediu para remarcar
    expect(ids).toContain("L-0060"); // no-show
    for (const id of ids) {
      const l = base.find((x) => x.id === id)!;
      expect(l.nao_contatar).toBe(false);
    }
    expect(base.filter((l) => l.etapa === "qualificacao" && !agendado(l)).every((l) => ids.includes(l.id))).toBe(true);
  });
  it("call cancelada volta para Aguardando agendamento", () => {
    const breno = base.find((l) => l.id === "L-0002")!;
    expect(() => aplicarEvento(breno, ev(breno, "marcar_call", REGUA.agora, { payload: { call_id: "L-0002-C1", status: "cancelada" } }))).toThrow(/motivo/);
    const c = aplicarEvento(breno, ev(breno, "marcar_call", REGUA.agora, { payload: { call_id: "L-0002-C1", status: "cancelada", motivo: "Lead viajou." } }));
    expect(c.calls[0].status).toBe("cancelada");
    expect(c.etapa).toBe("qualificacao");
    expect(aguardandoAgendamento(c)).toBe(true);
  });
});

describe("Reunião 13/11 · Fase 4: resultado das calls", () => {
  const base = criarBase();
  it("presença na sala marca a call sozinha", () => {
    const m = marcacoesAutomaticas(base);
    expect(m.map((x) => `${x.call.id}:${x.status}`).sort()).toEqual(["L-0048-C1:realizada", "L-0050-C1:no_show"]);
    const depois = aplicarMarcacoes(base);
    const mirela = depois.find((l) => l.id === "L-0048")!;
    expect(mirela.calls[0].status).toBe("realizada");
    expect(mirela.etapa).toBe("call_feita");
    expect(mirela.historico.at(-1)?.ator).toBe("sistema");
    expect(marcacoesAutomaticas(depois)).toHaveLength(0);
  });
  it("só o sistema marca sozinho; SDR continua marcando à mão", () => {
    const l = base.find((x) => x.id === "L-0010")!;
    expect(() => aplicarEvento(l, ev(l, "marcar_call", REGUA.agora, { autor: SISTEMA, payload: { call_id: "L-0010-C1", status: "realizada" } }))).toThrow(/SDR/);
    const ok = aplicarEvento(l, ev(l, "marcar_call", REGUA.agora, { payload: { call_id: "L-0010-C1", status: "realizada" } }));
    expect(ok.calls[0].status).toBe("realizada");
  });
  it("fechou com pagamento, não fechou com perda, sem resultado vira tarefa", () => {
    const depois = aplicarMarcacoes(base);
    const amelia = depois.find((l) => l.id === "L-0001")!;
    expect(resultadoDaCall(amelia, amelia.calls[0])).toBe("fechou");
    const pietro = depois.find((l) => l.id === "L-0059")!;
    expect(resultadoDaCall(pietro, pietro.calls[0])).toBe("nao_fechou");
    expect(callsSemResultado(depois).map((x) => x.lead.id)).toContain("L-0048");
    expect(callsParaMarcar(depois).map((x) => x.call.id).sort()).toEqual(["L-0010-C1", "L-0049-C1"]);
    const r = resumoCalls(depois);
    expect(r.automaticas).toBe(2);
    expect(r.realizadas).toBe(r.fechou + r.nao_fechou + r.sem_resultado);
  });
});

/* ---------------- Fase 5: sinal ---------------- */
import { aplicarSinaisDemo, estadoSinal, recuperacoes, resumoSinais, tipoPagamento } from "../regras/sinal";

describe("Reunião 13/11 · Fase 5: sinal", () => {
  const base = aplicarSinaisDemo(criarBase());
  const lead = (id: string) => base.find((l) => l.id === id)!;
  it("base antiga: até R$ 10 mil é sinal, acima é venda integral", () => {
    expect(tipoPagamento({ id: "x", call_id: "c", valor: 3000, em: REGUA.agora })).toBe("sinal");
    expect(tipoPagamento({ id: "x", call_id: "c", valor: 30000, em: REGUA.agora })).toBe("venda");
    expect(tipoPagamento({ id: "x", call_id: "c", valor: 30000, em: REGUA.agora, tipo: "sinal" })).toBe("sinal");
  });
  it("estados: em aberto, converteu e desistiu", () => {
    expect(estadoSinal(lead("L-0001"))).toMatchObject({ estado: "em_aberto", valor: 3000, dias: 2 });
    expect(estadoSinal(lead("L-0051"))?.estado).toBe("converteu");
    const quesia = estadoSinal(lead("L-0052"))!;
    expect(quesia.estado).toBe("desistiu");
    expect(quesia.motivo).toMatch(/devolução/);
    expect(lead("L-0052").etapa).toBe("perdido");
    expect(lead("L-0052").motivo_perda).toBe("cônjuge ou sócio");
    expect(estadoSinal(lead("L-0053"))).toBeNull(); // venda integral, sem sinal
  });
  it("resumo e conversão de sinal em venda", () => {
    const r = resumoSinais(base);
    expect(r).toMatchObject({ pagos: 3, emAberto: 1, converteu: 1, desistiu: 1 });
    expect(r.conversao).toBe(33);
  });
  it("desistência pede motivo; recuperar volta para Vendido; restante fecha", () => {
    const amelia = lead("L-0001");
    expect(() => aplicarEvento(amelia, ev(amelia, "sinal", REGUA.agora, { autor: SDR2, payload: { acao: "desistiu" } }))).toThrow(/motivo/);
    expect(() => aplicarEvento(amelia, ev(amelia, "sinal", REGUA.agora, { autor: SISTEMA, payload: { acao: "desistiu", motivo: "x" } }))).toThrow(/SDR ou pelo gestor/);
    const d = aplicarEvento(amelia, ev(amelia, "sinal", REGUA.agora, { autor: SDR2, payload: { acao: "desistiu", motivo: "Achou caro.", motivo_perda: "preço" } }));
    expect(estadoSinal(d)?.estado).toBe("desistiu");
    const r = aplicarEvento(d, ev(d, "sinal", REGUA.agora, { autor: SDR2, payload: { acao: "recuperou" } }));
    expect(r.etapa).toBe("vendido");
    expect(estadoSinal(r)?.estado).toBe("recuperado");
    const v = aplicarEvento(r, ev(r, "pagamento", REGUA.agora, { autor: SDR2, canal: "pagamento", payload: { pagamento_id: "P-REST", call_id: "L-0001-C1", valor: 27000, tipo: "restante" } }));
    expect(estadoSinal(v)?.estado).toBe("converteu");
  });
  it("quem desistiu vira tarefa de recuperação na fila da SDR", () => {
    expect(recuperacoes(base).map((x) => x.lead.id)).toEqual(["L-0052"]);
    const fila = filaDoDia(base, SCRIPTS);
    expect(fila.find((x) => x.lead.id === "L-0052")).toMatchObject({ nome: "Recuperar sinal", recuperacao: true });
  });
});

import * as IND from "../regras/indicacao";
import { proximoPasso } from "../regras/inbox";
import { renderToString } from "react-dom/server";
import { createElement as hReuniao } from "react";
import { Indicacoes } from "../components/Indicacoes";
import { PainelReuniao } from "../components/PainelReuniao";
describe("Reunião 13/11 · Fase 6: indicações em três categorias", () => {
  const demo = IND.aplicarIndicacoesDemo(aplicarSinaisDemo(criarBase()));
  const lead = (id: string) => demo.find((l) => l.id === id)!;
  it("categoria pelo prefixo do ref, sem mexer na origem", () => {
    expect(IND.lerRef("men_teo")).toEqual({ categoria: "mentorado", codigo: "teo" });
    expect(IND.lerRef("tools_clarice")).toEqual({ categoria: "tools", codigo: "clarice" });
    expect(IND.lerRef("emb_ana")).toEqual({ categoria: "embaixador", codigo: "ana" });
    expect(IND.lerRef("bio")).toBeNull();
    expect(lead("L-0009").origem).toBe("Indicação");
    expect(IND.indicacaoDoLead(lead("L-0009"), demo)).toMatchObject({ categoria: "mentorado", codigo: "teo", indicador: "Dr. Téo Brisamar" });
    expect(IND.indicacaoDoLead(lead("L-0005"), demo)).toMatchObject({ categoria: "tools", codigo: "clarice" });
    expect(IND.indicacaoDoLead(lead("L-0051"), demo)).toBeNull(); // veio por tráfego
  });
  it("cliente da base que indica entra em Mentorados, sem código", () => {
    expect(IND.indicacaoDoLead(lead("L-0029"), demo)).toMatchObject({ categoria: "mentorado", codigo: "L-0001", indicador: "Amélia Valeverde" });
    const r = IND.rankingPorCategoria(demo, "mentorado");
    expect(r[0]).toMatchObject({ codigo: "teo", indicados: 2, vendas: 1, conversao: 50 });
    expect(r.find((x) => x.codigo === "L-0001")).toMatchObject({ cliente: true, indicados: 1, detalhe: "Cliente da base (L-0001)" });
  });
  it("embaixador sem código fica por último", () => {
    const r = IND.rankingPorCategoria(demo, "embaixador");
    expect(r.at(-1)).toMatchObject({ codigo: null, nome: "Indicação sem código", indicados: 2, vendas: 1 });
    expect(r.map((x) => x.codigo).slice(0, 3)).toEqual(["ana", "rui", "lis"]);
  });
  it("a base dos testes não muda: os refs da demo só entram na App", () => {
    expect(criarBase().find((l) => l.id === "L-0009")!.ref).toBeUndefined();
    expect(IND.resumoCategorias(demo).map((x) => [x.categoria, x.indicados])).toEqual([
      ["embaixador", 4],
      ["mentorado", 4],
      ["tools", 2],
      ["outros", 0],
    ]);
  });
  it("pedido conta pelo script de indicação ou pelo registro na conversa", () => {
    expect(IND.pedidosDeIndicacao(lead("L-0001"))).toEqual([{ em: "2026-11-11T10:00:00-03:00", sdr: "sdr-2", como: "script" }]);
    expect(IND.pedidosDeIndicacao(lead("L-0051"))[0]).toMatchObject({ sdr: "sdr-2", como: "registro" });
    expect(IND.pedidosDeIndicacao(lead("L-0053"))).toEqual([]);
  });
  it("indicação por SDR: pedidos, respostas, obtidas e vendas", () => {
    const [lia, nina] = IND.indicacaoPorSdr(demo, ["sdr-1", "sdr-2"]);
    expect(nina).toMatchObject({ pedidos: 3, responderam: 1, obtidas: 1, vendas: 0, recebidos: 4, comIndicador: 2 });
    expect(lia).toMatchObject({ clientes: 0, pedidos: 0, recebidos: 6, comIndicador: 6 });
  });
  it("motor: pedido só pela SDR ou gestor, com ação válida e sem bloqueio", () => {
    const o = lead("L-0053");
    expect(() => aplicarEvento(o, ev(o, "indicacao", REGUA.agora, { payload: { acao: "x" } }))).toThrow(/inválida/);
    expect(() => aplicarEvento(o, ev(o, "indicacao", REGUA.agora, { autor: SISTEMA, payload: { acao: "pediu" } }))).toThrow(/SDR/);
    const pedido = aplicarEvento(o, ev(o, "indicacao", REGUA.agora, { payload: { acao: "pediu" } }));
    expect(IND.pedidosDeIndicacao(pedido)).toHaveLength(1);
    const bloq = aplicarEvento(o, ev(o, "opt_out", REGUA.agora, { autor: { id: o.id, nome: o.nome, papel: "lead" }, direcao: "entrada" }));
    expect(() => aplicarEvento(bloq, ev(bloq, "indicacao", REGUA.agora, { payload: { acao: "pediu" } }))).toThrow(/bloqueado/);
  });
  it("pedido feito sai do próximo passo do copiloto", () => {
    expect(proximoPasso(lead("L-0053")).titulo).toBe("Pedir indicação");
    expect(proximoPasso(lead("L-0001"))).toMatchObject({ titulo: "Indicação pedida", acao: "nenhuma" });
    expect(proximoPasso(lead("L-0001")).detalhe).toMatch(/11\/11/);
  });
  it("registrar quem indicou pela ficha muda a categoria", () => {
    const l = lead("L-0045");
    expect(IND.indicacaoDoLead(l, demo)).toMatchObject({ categoria: "embaixador", codigo: null });
    const r = aplicarEvento(l, ev(l, "edicao_sdr", REGUA.agora, { payload: { campo: "ref", valor: "emb_lis" } }));
    expect(IND.indicacaoDoLead(r, demo)).toMatchObject({ categoria: "embaixador", codigo: "lis", indicador: "Dra. Lis Monteclaro" });
    const c = aplicarEvento(l, ev(l, "edicao_sdr", REGUA.agora, { payload: { campo: "indicado_por", valor: "L-0055" } }));
    expect(IND.indicacaoDoLead(c, demo)).toMatchObject({ categoria: "mentorado", codigo: "L-0055" });
  });
  it("telas: abas, ranking por categoria e indicação por SDR no painel", () => {
    const html = renderToString(hReuniao(Indicacoes, { leads: demo, avisar: () => {}, registrar: () => true }));
    for (const id of ["resumo-indicacoes", "ind-aba-mentorado", "ind-aba-tools", "ranking-embaixador", "embaixador-ana", "embaixador-sem-codigo", "registrar-indicador"])
      expect(html).toContain(`data-testid="${id}"`);
    const painel = renderToString(
      hReuniao(PainelReuniao, {
        leads: demo,
        acoes: { abrir() {}, registrarSinal() {}, naoFechou() {}, marcar() {}, registrarRestante() {}, desistiu() {}, recuperacao() {} },
      }),
    );
    expect(painel).toContain('data-testid="indicacao-por-sdr"');
    expect(painel).toContain('data-testid="indicacao-sdr-2"');
  });
});

import * as LIG from "../regras/ligacoes";
import * as SS from "../regras/social-seller";
import { SocialSeller } from "../components/SocialSeller";
describe("Reunião 13/11 · Fase 7: ligações com resultado", () => {
  const base = criarBase();
  const comLig = LIG.comLigacoesDemo(base);
  it("resultado: o registrado vale; a antiga vale pela atendida", () => {
    const kiara = base.find((l) => l.id === "L-0011")!;
    const [perdida, atendida] = LIG.ligacoesDoLead(kiara);
    expect(LIG.resultadoDaLigacao(perdida)).toBe("nao_atendeu");
    expect(LIG.resultadoDaLigacao(atendida)).toBe("conversou");
    expect(LIG.resultadoDaLigacao({ ...perdida, payload: { resultado: "caixa_postal" } })).toBe("caixa_postal");
  });
  it("motor: resultado precisa existir e bater com a atendida", () => {
    const l = base.find((x) => x.id === "L-0021")!;
    const lig = (resultado: string, atendida: boolean) => ev(l, "ligacao", REGUA.agora, { atendida, duracao: atendida ? 120 : 0, payload: { resultado } });
    expect(() => aplicarEvento(l, lig("talvez", true))).toThrow(/inválido/);
    expect(() => aplicarEvento(l, lig("agendou", false))).toThrow(/não bate/);
    expect(() => aplicarEvento(l, lig("caixa_postal", true))).toThrow(/não bate/);
    expect(LIG.ligacoesDoLead(aplicarEvento(l, lig("caixa_postal", false)))).toHaveLength(1);
  });
  it("as ligações da demo entram no meio do histórico sem mudar trocas nem parados", () => {
    const lead = (ls: Lead[], id: string) => ls.find((x) => x.id === id)!;
    expect(lead(comLig, "L-0029").ultimo_contato).toBe(lead(base, "L-0029").ultimo_contato);
    expect(lead(comLig, "L-0054").etapa).toBe("vendido");
    const a = trocasDevidas(base, REGUA.agora, REGUA),
      b = trocasDevidas(comLig, REGUA.agora, REGUA);
    expect([b.trocas.length, b.acumulo.length]).toEqual([a.trocas.length, a.acumulo.length]);
    expect(comLig.filter((l) => parado(l)).length).toBe(base.filter((l) => parado(l)).length);
  });
  it("ligações por SDR: atendidas, duração média e resultado", () => {
    const [lia, nina] = LIG.ligacoesPorSdr(comLig, ["sdr-1", "sdr-2"]);
    expect(lia).toMatchObject({ ligacoes: 6, atendidas: 3, pctAtendidas: 50, duracaoMedia: 4 });
    expect(lia.porResultado).toEqual({ agendou: 0, conversou: 2, sem_interesse: 1, nao_atendeu: 2, caixa_postal: 1 });
    expect(nina).toMatchObject({ ligacoes: 8, atendidas: 5, pctAtendidas: 63, duracaoMedia: 3.4 });
    expect(nina.porResultado.agendou).toBe(3);
  });
});

describe("Reunião 13/11 · Fase 7: Social Seller", () => {
  const base = criarBase();
  const r = SS.resumoSocialSeller(SS.ABORDAGENS, base, SCRIPTS);
  it("meta do dia, dias úteis na meta e resultados da semana", () => {
    expect(r).toMatchObject({ hoje: 22, metaDia: 30, diasUteis: 5, diasNaMeta: 4, semana: 165, leads: 3, calls: 1 });
    expect(r.porDia.map((x) => x.dia)).toEqual(["2026-11-06", "2026-11-07", "2026-11-08", "2026-11-09", "2026-11-10", "2026-11-11", "2026-11-12"]);
    expect(r.aquecimento.aquecidas!).toBeGreaterThan(r.aquecimento.frias!);
  });
  it("lead e call vêm do CRM", () => {
    const breno = SS.ABORDAGENS.find((a) => a.lead_id === "L-0002")!;
    const ravi = SS.ABORDAGENS.find((a) => a.lead_id === "L-0013")!;
    expect(SS.resultadoFinal(breno, base)).toBe("call");
    expect(SS.resultadoFinal(ravi, base)).toBe("lead");
    expect(SS.resultadoFinal({ ...ravi, lead_id: undefined, resultado: "respondeu" }, base)).toBe("respondeu");
  });
  it("aderência ao script só conta script aprovado com a tag do Social Seller", () => {
    expect(r.scriptsAprovados).toBe(0);
    expect(r.pctComScript).toBe(0);
    const script = { ...SCRIPTS[0], id: "s-ss", status: "aprovado" as const, tags: ["Social Seller"] };
    const com = [...SS.ABORDAGENS, { ...SS.novaAbordagem({ perfil: "@dra.teste.ok", tipo: "direct", aquecida: true, script_id: "s-ss", resultado: "respondeu" }) }];
    const r2 = SS.resumoSocialSeller(com, base, [...SCRIPTS, script]);
    expect(r2.scriptsAprovados).toBe(1);
    expect(r2.pctComScript).toBe(1);
  });
  it("nova abordagem tira a arroba e recusa @ inválido", () => {
    expect(SS.novaAbordagem({ perfil: " @@dra.lara ", tipo: "story", aquecida: false, script_id: null, resultado: "sem_resposta" })).toMatchObject({ perfil: "dra.lara", em: REGUA.agora });
    expect(() => SS.novaAbordagem({ perfil: "", tipo: "direct", aquecida: true, script_id: null, resultado: "sem_resposta" })).toThrow(/Informe/);
    expect(() => SS.novaAbordagem({ perfil: "dra lara!", tipo: "direct", aquecida: true, script_id: null, resultado: "sem_resposta" })).toThrow(/letras/);
  });
  it("telas: ligações e Social Seller no painel; roteiro e aviso de script na tela", () => {
    const painel = renderToString(
      hReuniao(PainelReuniao, {
        leads: LIG.comLigacoesDemo(base),
        acoes: { abrir() {}, registrarSinal() {}, naoFechou() {}, marcar() {}, registrarRestante() {}, desistiu() {}, recuperacao() {} },
        social: { abordagens: SS.ABORDAGENS, scripts: SCRIPTS },
      }),
    );
    for (const id of ["ligacoes-por-sdr", "ligacoes-sdr-1", "social-seller-resumo"]) expect(painel).toContain(`data-testid="${id}"`);
    const tela = renderToString(hReuniao(SocialSeller, { leads: base, scripts: SCRIPTS, abordagens: SS.ABORDAGENS, registrar() {}, criarScript() {} }));
    for (const id of ["social-meta", "social-roteiro", "social-sem-script", "social-form", "social-abordagens"]) expect(tela).toContain(`data-testid="${id}"`);
  });
});

import * as QL from "../regras/qualificacao";
import * as AQ from "../regras/aquisicao";
import * as PV from "../regras/provas";
import { scriptDaEtapa, varianteParaLead } from "../regras/scripts";
import { ProvasSociais } from "../components/ProvasSociais";
import { PainelAquisicao } from "../components/PainelAquisicao";
describe("Reunião 13/11 · Fase 8: qualificação e ficha", () => {
  const base = criarBase();
  const lead = (id: string) => base.find((l) => l.id === id)!;
  it("faixas de prazo", () => {
    expect(QL.faixaPrazo("Agora")).toBe("agora");
    expect(QL.faixaPrazo("Nos próximos 30 dias")).toBe("agora");
    expect(QL.faixaPrazo("Nos próximos 3 meses")).toBe("tres_meses");
    expect(QL.faixaPrazo("Me chama em março, depois que terminar")).toBe("depois");
    expect(QL.faixaPrazo("")).toBeNull();
  });
  it("respostas que não batem: prazo, atendimento, especialidade", () => {
    expect(QL.incoerencias(lead("L-0002")).map((x) => x.id)).toEqual(["prazo"]);
    expect(QL.incoerencias(lead("L-0061")).map((x) => x.id)).toEqual(["atendimento"]);
    expect(QL.incoerencias(lead("L-0062"))).toEqual([]);
    const l = lead("L-0010");
    const f = { ...l.formulario!, tem_especialidade: "Não", especialidade: "Pediatria" };
    expect(QL.incoerencias({ ...l, formulario: f }).map((x) => x.id)).toEqual(["especialidade-nao", "especialidade"]);
  });
  it("agenda guarda a resposta do decisor e aponta 'decide sozinho' contra a conversa", () => {
    const dante = lead("L-0004");
    const r = aplicarEvento(
      dante,
      ev(dante, "agenda", REGUA.agora, { payload: { call_id: "C-T", inicio: "2026-11-16T10:00:00-03:00", decisor_confirmado: true, decisor: "sozinho" } }),
    );
    expect(r.calls.find((c) => c.id === "C-T")?.decisor).toBe("sozinho");
    expect(QL.incoerencias(r).find((x) => x.id === "decisor-sozinho")?.texto).toMatch(/o pai e a mãe/);
  });
  it("formulário novo traz dificuldade e situação de atendimento", () => {
    expect(lead("L-0062").formulario).toMatchObject({ atendimento: "misto", dificuldade: "Ter pacientes particulares que voltam" });
    expect(QL.nomeAtendimento("plantao")).toBe("Só plantão");
  });
  it("origem desconhecida: a SDR classifica pela ficha", () => {
    const l = lead("L-0042");
    expect(l.origem).toBe("Revisar origem");
    const c = aplicarEvento(l, ev(l, "edicao_sdr", REGUA.agora, { payload: { campo: "origem", valor: "Tráfego" } }));
    expect(c.origem).toBe("Tráfego");
  });
  // A ficha em abas abre num modal (portal): o teste de interface confere as abas.
});

describe("Reunião 13/11 · Fase 8: scripts A/B/C, provas, aquisição e operação", () => {
  const base = criarBase();
  const lead = (id: string) => base.find((l) => l.id === id)!;
  it("variantes aprovadas se revezam por lead; em validação não entra", () => {
    const envio = SCRIPTS.find((s) => s.id === "s-envio-bant")!;
    expect(varianteParaLead(SCRIPTS, envio, "L-0001").id).toBe("s-envio-bant");
    const comB = SCRIPTS.map((s) => (s.id === "s-qualificacao-rapida" ? { ...s, status: "aprovado" as const } : s));
    const ids = base.map((l) => varianteParaLead(comB, envio, l.id).id);
    expect(new Set(ids)).toEqual(new Set(["s-envio-bant", "s-qualificacao-rapida"]));
    expect(varianteParaLead(comB, envio, "L-0003").id).toBe(varianteParaLead(comB, envio, "L-0003").id);
    const quem = base.find((l) => l.etapa === "respondido" && varianteParaLead(comB, envio, l.id).id === "s-qualificacao-rapida")!;
    const sug = scriptDaEtapa(comB, quem, "responder");
    if (sug?.script.variante) expect(sug.motivo).toMatch(/variante/);
  });
  it("prova sugerida: mesma especialidade e autorizada; sem ela, a de todas", () => {
    expect(PV.provaSugerida(lead("L-0044"))?.id).toBe("PV-01");
    expect(PV.provaSugerida(lead("L-0045"))?.id).toBe("PV-05"); // gineco: a prova da área está sem autorização
    const com = LIG.comEventosNoMeio(base, PV.eventosProvaDemo());
    const m = PV.metricasProvas(com);
    expect(m.find((x) => x.prova.id === "PV-01")).toMatchObject({ usos: 3, respostas: 3, pct: 100 });
    expect(m.find((x) => x.prova.id === "PV-05")).toMatchObject({ usos: 2, respostas: 1, pct: 50 });
  });
  it("aquisição: campanha com melhor resultado e publicações", () => {
    const c = AQ.porCampanha(base);
    expect(c[0].melhor).toBe(true);
    expect(c.filter((x) => x.melhor)).toHaveLength(1);
    expect(AQ.resultadoPorPost(base)[0]).toMatchObject({ id: "P-01", vendas: 1 });
  });
  it("operação por SDR nos últimos 7 dias", () => {
    const [lia, nina] = AQ.operacaoPorSdr(base, ["sdr-1", "sdr-2"]);
    expect(lia).toMatchObject({ recebidos: 12, perdas: 0, etapaPerda: null });
    expect(nina.etapaPerda).toEqual({ etapa: "call_feita", n: 1 });
    expect(lia.primeiraResposta).not.toBeNull();
  });
  it("telas: provas, campanha, publicações e operação", () => {
    expect(renderToString(hReuniao(ProvasSociais, { leads: base }))).toContain('data-testid="prova-PV-04"');
    const aq = renderToString(hReuniao(PainelAquisicao, { leads: base }));
    expect(aq).toContain('data-testid="por-campanha"');
    expect(aq).toContain('data-testid="publicacao-P-01"');
    const painel = renderToString(
      hReuniao(PainelReuniao, {
        leads: base,
        acoes: { abrir() {}, registrarSinal() {}, naoFechou() {}, marcar() {}, registrarRestante() {}, desistiu() {}, recuperacao() {} },
      }),
    );
    expect(painel).toContain('data-testid="operacao-7dias"');
  });
});

import { entender as entenderOS } from "../regras/mdros/entender";
import { executarFerramenta } from "../regras/mdros/ferramentas";
import { EQUIPE as EQUIPE_OS, REGUA as REGUA_OS } from "../config";
import { callsIniciais } from "../dados/calls";
import { cadenciasIniciais } from "../regras/cadencias";
describe("Reunião 13/11 · Fase 9: MDR OS responde os itens da reunião", () => {
  const gestor = EQUIPE_OS.find((u) => u.papel === "gestor")! as { id: string; nome: string; papel: "gestor" };
  const lia = EQUIPE_OS.find((u) => u.id === "sdr-1")! as { id: string; nome: string; papel: "sdr" };
  const demo = aplicarTrocas(
    IND.aplicarIndicacoesDemo(aplicarSinaisDemo(aplicarMarcacoes(LIG.comEventosNoMeio(criarBase(), [...LIG.eventosLigacaoDemo(), ...PV.eventosProvaDemo()])))),
  ).leads;
  const ctx = () => ({ leads: demo, scripts: SCRIPTS, cadencias: cadenciasIniciais(), calls: callsIniciais(), regua: REGUA_OS });
  const perguntar = (q: string, quem: typeof gestor | typeof lia = gestor) => executarFerramenta(entenderOS(q, quem, demo), quem, ctx());
  it.each([
    ["Me mostra quem trocou de SDR", "trocas"],
    ["Tem lead no plantão agora?", "plantao"],
    ["Quais os horários livres de sexta?", "horarios_livres"],
    ["Quantos sinais estão em aberto?", "sinais"],
    ["Quem mais indicou entre os mentorados?", "indicacoes"],
    ["A Lia pediu indicação essa semana?", "pedidos_indicacao"],
    ["Qual a duração média das ligações?", "ligacoes"],
    ["Quantas abordagens a Social Seller fez?", "social_seller"],
    ["Tem prova social pra ginecologista?", "provas"],
    ["Quem tem mais carga hoje?", "capacidade"],
    ["Tem lead com resposta inconsistente?", "incoerencias"],
  ])("%s → %s", (q, intencao) => expect(entenderOS(q, gestor, demo).intencao).toBe(intencao));
  it("números batem com as telas", () => {
    expect(perguntar("Quais leads trocaram de SDR?").itens[0].detalhe).toMatch(/^Lia → Nina/);
    expect(perguntar("Quem pagou sinal?").resumo).toMatch(/^3 sinais pagos: 1 converteram/);
    expect(perguntar("Quantas ligações a Lia fez?").itens[0].detalhe).toMatch(/^6 ligações · 3 atendidas \(50%\)/);
    expect(perguntar("Quais horários livres do closer?").itens[0].nome).toBe("sexta-feira, 13/11, 09:00");
    expect(perguntar("Quais leads têm respostas que não batem?").itens.map((i) => i.lead_id)).toEqual(["L-0002", "L-0061"]);
    expect(perguntar("Tem prova social pra ginecologista?").resumo).toBe("Para Ginecologia e obstetrícia: Print de depoimento da mentoria em grupo (print, autorizada).");
    expect(perguntar("Quem tem mais folga?").resumo).toMatch(/^Nina tem mais folga/);
    expect(perguntar("Como está a Social Seller?").itens.at(-1)).toEqual({ nome: "Bônus", detalhe: "A definir" });
  });
  it("SDR vê só o que é dela; ranking, capacidade e Social Seller ficam com o gestor", () => {
    for (const q of ["Quantas indicações por categoria?", "Como está a Social Seller?", "Qual a carga das SDRs?"]) expect(perguntar(q, lia).status).toBe("restrita");
    const pedidos = perguntar("Quantos pedidos de indicação eu fiz?", lia);
    expect(pedidos.itens.map((i) => i.nome)).toEqual(["Lia"]);
    expect(perguntar("Quantas ligações a Nina fez?", lia).status).toBe("restrita");
    expect(perguntar("Quantas ligações eu fiz?", lia).itens.map((i) => i.nome)).toEqual(["Lia"]);
    expect(perguntar("Quem pagou sinal?", lia).total).toBe(0); // os sinais da demo são da carteira da Nina
  });
});
