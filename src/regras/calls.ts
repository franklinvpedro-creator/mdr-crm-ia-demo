/**
 * Resultado das calls (reunião de 13/11). Funções puras.
 *
 * Registro automático na demo: a presença fictícia na sala da reunião
 * (src/dados/presenca-calls.json) marca a call como realizada ou no-show, e o
 * pagamento marca "fechou". O que não dá para saber sozinho (não fechou e o
 * motivo) vira tarefa para o gestor. Na versão real, a presença vem da
 * ferramenta de reunião e o pagamento vem do checkout.
 * Autor: Pedro.
 */
import type { Call, Evento, Lead, Regua } from "../modelo";
import { EQUIPE, REGUA } from "../config";
import { aplicarEvento, ms } from "./motor";
import presencaJson from "../dados/presenca-calls.json";

export type Presenca = { entrou: boolean; entrou_em?: string; minutos?: number };
const PRESENCA = presencaJson as unknown as Record<string, Presenca>;
export const presencaDa = (callId: string): Presenca | null => {
  const p = PRESENCA[callId];
  return p && typeof p === "object" ? p : null;
};
/** Tolerância para considerar no-show quando ninguém entrou na sala. */
export const TOLERANCIA_MIN = 15;

export type Marcacao = { lead: Lead; call: Call; status: "realizada" | "no_show"; em: string };
/** Calls agendadas que a presença na sala já resolve. */
export function marcacoesAutomaticas(leads: Lead[], agora: string = REGUA.agora): Marcacao[] {
  const out: Marcacao[] = [];
  for (const l of leads)
    for (const c of l.calls) {
      if (c.status !== "agendada") continue;
      const p = presencaDa(c.id);
      if (!p) continue;
      const fim = ms(c.inicio) + TOLERANCIA_MIN * 60000;
      if (fim > ms(agora)) continue;
      const ultimo = l.eventos.at(-1)?.em;
      const em = new Date(Math.max(fim, ultimo ? ms(ultimo) : 0)).toISOString();
      out.push({ lead: l, call: c, status: p.entrou ? "realizada" : "no_show", em });
    }
  return out;
}
export function eventoMarcacao(m: Marcacao): Evento {
  const p = presencaDa(m.call.id);
  return {
    id: `auto-${m.call.id}`,
    lead_id: m.lead.id,
    tipo: "marcar_call",
    em: m.em,
    canal: "agenda",
    direcao: "interno",
    autor: { id: "sistema", nome: "Sistema", papel: "sistema" },
    texto:
      m.status === "realizada"
        ? `Call marcada sozinha como realizada: o lead entrou na sala${p?.minutos ? ` e ficou ${p.minutos} min` : ""}.`
        : `Call marcada sozinha como no-show: ninguém entrou na sala em ${TOLERANCIA_MIN} min.`,
    payload: { call_id: m.call.id, status: m.status, automatico: true, fonte: "presenca" },
  };
}
export function aplicarMarcacoes(leads: Lead[], agora: string = REGUA.agora, r: Regua = REGUA): Lead[] {
  const ms_ = marcacoesAutomaticas(leads, agora);
  if (!ms_.length) return leads;
  const porLead = new Map<string, Marcacao[]>();
  for (const m of ms_) porLead.set(m.lead.id, [...(porLead.get(m.lead.id) || []), m]);
  return leads.map((l) => (porLead.get(l.id) || []).reduce((x, m) => aplicarEvento(x, eventoMarcacao({ ...m, lead: x }), r), l));
}

/* ---------- Resultado de cada call ---------- */
export type Resultado = "agendada" | "fechou" | "nao_fechou" | "sem_resultado" | "no_show" | "remarcada" | "cancelada";
export const NOME_RESULTADO: Record<Resultado, string> = {
  agendada: "Agendada",
  fechou: "Fechou",
  nao_fechou: "Não fechou",
  sem_resultado: "Sem resultado",
  no_show: "No-show",
  remarcada: "Remarcada",
  cancelada: "Cancelada",
};
const PERDEU = ["perdido", "desqualificado", "agora_nao", "banco"];
export function resultadoDaCall(l: Lead, c: Call): Resultado {
  if (c.status === "agendada") return "agendada";
  if (c.status === "no_show") return "no_show";
  if (c.status === "reagendada") return "remarcada";
  if (c.status === "cancelada") return "cancelada";
  if (l.pagamentos.some((p) => p.call_id === c.id)) return "fechou";
  if (PERDEU.includes(l.etapa)) return "nao_fechou";
  return "sem_resultado";
}
export const automatica = (l: Lead, c: Call) => l.eventos.some((e) => e.tipo === "marcar_call" && e.payload?.call_id === c.id && e.payload?.automatico);

export type ResumoCalls = Record<Resultado, number> & { total: number; realizadas: number; comparecimento: number | null; automaticas: number };
export function resumoCalls(leads: Lead[], sdr: string | null = null): ResumoCalls {
  const base = leads.filter((l) => !sdr || l.sdr_id === sdr);
  const conta = { agendada: 0, fechou: 0, nao_fechou: 0, sem_resultado: 0, no_show: 0, remarcada: 0, cancelada: 0 } as Record<Resultado, number>;
  let automaticas = 0,
    total = 0;
  for (const l of base)
    for (const c of l.calls) {
      conta[resultadoDaCall(l, c)]++;
      total++;
      if (automatica(l, c)) automaticas++;
    }
  const realizadas = conta.fechou + conta.nao_fechou + conta.sem_resultado;
  return { ...conta, total, realizadas, automaticas, comparecimento: realizadas + conta.no_show ? Math.round((100 * realizadas) / (realizadas + conta.no_show)) : null };
}
export function resumoCallsPorSdr(leads: Lead[]) {
  return EQUIPE.filter((e) => e.papel === "sdr").map((s) => ({ sdr: s.id, nome: s.nome, ...resumoCalls(leads, s.id) }));
}
/** Realizadas sem resultado: o gestor registra sinal, venda ou o motivo de não fechar. */
export function callsSemResultado(leads: Lead[]) {
  return leads.flatMap((l) => l.calls.filter((c) => resultadoDaCall(l, c) === "sem_resultado").map((c) => ({ lead: l, call: c })));
}
/** Calls que passaram do horário sem marcação nem presença: o gestor marca. */
export function callsParaMarcar(leads: Lead[], agora: string = REGUA.agora) {
  return leads.flatMap((l) =>
    l.calls.filter((c) => c.status === "agendada" && ms(c.inicio) + TOLERANCIA_MIN * 60000 <= ms(agora)).map((c) => ({ lead: l, call: c })),
  );
}
