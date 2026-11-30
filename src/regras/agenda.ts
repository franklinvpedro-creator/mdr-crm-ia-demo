/**
 * Call, lembrete e agenda: três lembretes programados por call (24 h, 2 h e
 * 10 min antes), sugestão de reagendar quando o lead avisa que não vai poder,
 * e a agenda do dia e da semana. Funções puras; nada é enviado.
 * Autor: Pedro.
 */
import type { Call, Lead } from "../modelo";
import { EQUIPE, REGUA } from "../config";
import { ms } from "./motor";
import { closerDe, validarAgendamento } from "./agenda-crm";

const H = 3600000;
const FUSO = "America/Fortaleza";
export const LINK_REUNIAO = "https://reuniao.mdr.exemplo";
export const ANTECEDENCIAS = [
  { id: "24h", rotulo: "24 h antes", horas: 24 },
  { id: "2h", rotulo: "2 h antes", horas: 2 },
  { id: "10min", rotulo: "10 min antes", horas: 10 / 60 },
] as const;

const fmt = (iso: string, o: Intl.DateTimeFormatOptions) => new Date(iso).toLocaleString("pt-BR", { timeZone: FUSO, ...o });
export const diaHora = (iso: string) =>
  `${fmt(iso, { weekday: "long" }).replace("-feira", "")}, ${fmt(iso, { day: "2-digit", month: "2-digit" })}, às ${fmt(iso, { hour: "2-digit", minute: "2-digit" })}`;

export type Lembrete = {
  id: string;
  call_id: string;
  rotulo: string;
  em: string;
  texto: string;
  status: "programado" | "horário passou";
};
/**
 * Lembretes de uma call agendada. Texto fixo, com o link fictício da reunião.
 * Call cancelada, reagendada ou já marcada não gera lembrete; quem pediu para
 * parar também não recebe.
 */
export function lembretesDaCall(l: Lead, c: Call, agora: string = REGUA.agora): Lembrete[] {
  if (l.nao_contatar || c.status !== "agendada") return [];
  const nome = l.nome.split(" ")[0];
  const link = `${LINK_REUNIAO}/${c.id.toLowerCase()}`;
  return ANTECEDENCIAS.map((a) => {
    const em = new Date(ms(c.inicio) - a.horas * H).toISOString();
    const texto =
      a.id === "24h"
        ? `Oi, ${nome}! Lembrete da nossa conversa ${diaHora(c.inicio)}. O link é este: ${link}. Se precisar mudar o horário, é só me avisar.`
        : a.id === "2h"
          ? `${nome}, nossa conversa é daqui a 2 horas. O link: ${link}.`
          : `${nome}, começamos em 10 minutos. Te espero aqui: ${link}.`;
    return { id: `${c.id}-${a.id}`, call_id: c.id, rotulo: a.rotulo, em, texto, status: ms(em) > ms(agora) ? "programado" : "horário passou" };
  });
}

/* ---------- Reagendar ---------- */
const RE_NAO_VAI = /(n[aã]o vou (poder|conseguir)|n[aã]o (consigo|vai dar|d[aá]) (ir|amanh[aã]|hoje|nesse|neste|mais)|surgiu (um|uma) (plant[aã]o|imprevisto|cirurgia)|imprevisto|preciso (remarcar|desmarcar)|d[aá] pra remarcar|vou ter que (cancelar|remarcar))/i;
/** Próximo dia liberado na régua, no mesmo horário de Fortaleza. */
export function proximoHorario(inicio: string, diasDeCall: number[] = REGUA.diasDeCall): string {
  if (!diasDeCall.length || diasDeCall.some((d) => !Number.isInteger(d) || d < 0 || d > 6)) throw new Error("Configure ao menos um dia válido de call.");
  let t = ms(inicio) + 24 * H;
  while (!diasDeCall.includes(new Date(t - 3 * H).getUTCDay())) t += 24 * H;
  return new Date(t).toISOString();
}
export type SugestaoReagendar = { call: Call; motivo: string; novoInicio: string };
/**
 * O lead escreveu, depois de marcar, que não vai poder: sugere reagendar em
 * 1 clique, no próximo dia útil no mesmo horário. A SDR confere.
 */
export function sugerirReagendar(l: Lead, agora: string = REGUA.agora, leads?: Lead[]): SugestaoReagendar | null {
  if (l.nao_contatar) return null;
  const call = l.calls.filter((c) => c.status === "agendada").sort((a, b) => ms(b.inicio) - ms(a.inicio))[0];
  if (!call) return null;
  const msg = [...l.eventos]
    .reverse()
    .find((e) => e.autor.papel === "lead" && ["mensagem", "audio"].includes(e.tipo) && ms(e.em) >= ms(call.criada_em) && ms(e.em) <= ms(agora));
  if (!msg || !RE_NAO_VAI.test(msg.texto)) return null;
  let novoInicio = proximoHorario(call.inicio);
  // Reunião de 13/11: a agenda do CRM é a principal; o horário sugerido precisa estar livre.
  if (leads) {
    const v = validarAgendamento(leads, novoInicio, closerDe(call.closer), REGUA, [call.id]);
    if (!v.ok) novoInicio = v.livres.find((h) => ms(h) >= ms(novoInicio)) || v.livres[0] || novoInicio;
  }
  return { call, motivo: msg.texto, novoInicio };
}
/** Payload do evento de agenda que cria a call nova ligada à anterior. */
export const payloadReagendar = (s: SugestaoReagendar) => ({
  call_id: `${s.call.id}-R${s.novoInicio.slice(5, 10).replace("-", "")}`,
  inicio: s.novoInicio,
  call_pai: s.call.id,
  decisor_confirmado: s.call.decisor_confirmado,
  motivo: "Lead pediu para remarcar.",
  retomada_manual: false,
});

/* ---------- Agenda do dia e da semana ---------- */
export type ItemAgenda = { lead: Lead; call: Call; sdr: string; lembretes: Lembrete[]; reagendar: SugestaoReagendar | null };
const diaLocal = (iso: string) => new Date(ms(iso) - 3 * H).toISOString().slice(0, 10);
export function agenda(leads: Lead[], periodo: "dia" | "semana", agora: string = REGUA.agora): ItemAgenda[] {
  const hoje = diaLocal(agora);
  const limite = ms(hoje + "T00:00:00-03:00") + (periodo === "dia" ? 1 : 7) * 24 * H;
  const out: ItemAgenda[] = [];
  for (const l of leads)
    for (const c of l.calls) {
      if (c.status !== "agendada" || l.nao_contatar) continue;
      const t = ms(c.inicio);
      if (diaLocal(c.inicio) < hoje || t >= limite) continue;
      out.push({
        lead: l,
        call: c,
        sdr: EQUIPE.find((s) => s.id === l.sdr_id)?.nome || "SDR",
        lembretes: lembretesDaCall(l, c, agora),
        reagendar: sugerirReagendar(l, agora, leads),
      });
    }
  return out.sort((a, b) => ms(a.call.inicio) - ms(b.call.inicio));
}
