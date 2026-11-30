/**
 * Agenda do CRM como agenda principal (reunião de 13/11). Funções puras.
 *
 * Decisão do Pedro: a agenda principal é a do próprio CRM. Ela não pode deixar
 * marcar uma call em cima de outra. Proposta (validar): horários dos closers em
 * src/dados/closers.json, calls de 60 min, só nos dias de call da régua.
 * Autor: Pedro.
 */
import type { Call, Lead, Regua } from "../modelo";
import { REGUA } from "../config";
import { ms } from "./motor";
import closersJson from "../dados/closers.json";

export type Closer = { id: string; nome: string; dias: number[]; janelas: [string, string][]; duracaoMin: number };
export const CLOSERS = closersJson as Closer[];
export const closerDe = (nome?: string | null) => CLOSERS.find((c) => c.nome === nome) || CLOSERS[0];

const MIN = 60000;
const FUSO = 3 * 3600000;
const local = (iso: string) => new Date(ms(iso) - FUSO);
const diaSemana = (iso: string) => local(iso).getUTCDay();
const minutoDoDia = (iso: string) => local(iso).getUTCHours() * 60 + local(iso).getUTCMinutes();
const minutos = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
/** ISO com fuso de Fortaleza para um dia (YYYY-MM-DD) e minuto do dia. */
const emLocal = (dia: string, min: number) =>
  new Date(`${dia}T${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}:00-03:00`).toISOString();
const diaLocal = (iso: string) => local(iso).toISOString().slice(0, 10);

export type Ocupado = { lead: Lead; call: Call };
/** Calls marcadas do closer (status agendada). */
export function ocupados(leads: Lead[], closer: Closer = CLOSERS[0]): Ocupado[] {
  return leads.flatMap((l) =>
    l.calls.filter((c) => c.status === "agendada" && closerDe(c.closer).id === closer.id).map((c) => ({ lead: l, call: c })),
  );
}
/** Outra call do mesmo closer que se sobrepõe ao horário (60 min). */
export function conflito(leads: Lead[], inicio: string, closer: Closer = CLOSERS[0], ignorar: string[] = []): Ocupado | null {
  const t = ms(inicio);
  return (
    ocupados(leads, closer).find(
      (o) => !ignorar.includes(o.call.id) && Math.abs(ms(o.call.inicio) - t) < closer.duracaoMin * MIN,
    ) || null
  );
}
/** O horário cai num dia de call e inteiro dentro de uma janela do closer. */
export function dentroDoAtendimento(inicio: string, closer: Closer = CLOSERS[0], r: Regua = REGUA): boolean {
  const dia = diaSemana(inicio);
  if (!closer.dias.includes(dia) || !(r.diasDeCall || [1, 2, 3, 4, 5]).includes(dia)) return false;
  const m = minutoDoDia(inicio);
  return closer.janelas.some(([a, b]) => m >= minutos(a) && m + closer.duracaoMin <= minutos(b));
}
/** Próximos horários livres do closer a partir de um momento (no máximo 21 dias à frente). */
export function horariosLivres(
  leads: Lead[],
  aPartirDe: string = REGUA.agora,
  n = 3,
  closer: Closer = CLOSERS[0],
  r: Regua = REGUA,
  ignorar: string[] = [],
): string[] {
  const out: string[] = [];
  const inicio = ms(aPartirDe);
  for (let d = 0; d < 21 && out.length < n; d++) {
    const dia = diaLocal(new Date(inicio + d * 24 * 3600000).toISOString());
    for (const [a, b] of closer.janelas) {
      for (let m = minutos(a); m + closer.duracaoMin <= minutos(b) && out.length < n; m += closer.duracaoMin) {
        const iso = emLocal(dia, m);
        if (ms(iso) < inicio) continue;
        if (!dentroDoAtendimento(iso, closer, r)) continue;
        if (conflito(leads, iso, closer, ignorar)) continue;
        out.push(iso);
      }
    }
  }
  return out;
}
export type Validacao = { ok: true } | { ok: false; motivo: string; livres: string[] };
const quando = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Fortaleza", weekday: "long", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
/** Valida um agendamento na agenda do CRM: dia de call, janela do closer e sem conflito. */
export function validarAgendamento(
  leads: Lead[],
  inicio: string,
  closer: Closer = CLOSERS[0],
  r: Regua = REGUA,
  ignorar: string[] = [],
): Validacao {
  const livres = () => horariosLivres(leads, ms(inicio) > ms(r.agora) ? inicio : r.agora, 3, closer, r, ignorar);
  if (!dentroDoAtendimento(inicio, closer, r))
    return { ok: false, motivo: `Fora do atendimento do ${closer.nome}: ${quando(inicio)}.`, livres: livres() };
  const c = conflito(leads, inicio, closer, ignorar);
  if (c)
    return { ok: false, motivo: `Já tem call de ${c.lead.nome} nesse horário (${quando(c.call.inicio)}).`, livres: livres() };
  return { ok: true };
}
export const textoHorario = quando;

/* ---------- Consulta da semana ---------- */
export type Slot = { inicio: string; ocupado: Ocupado | null };
export type DiaAgenda = { dia: string; nome: string; slots: Slot[] };
/** Semana do closer (dias de call), com cada horário livre ou ocupado. */
export function semanaDoCloser(leads: Lead[], aPartirDe: string = REGUA.agora, closer: Closer = CLOSERS[0], r: Regua = REGUA, dias = 7): DiaAgenda[] {
  const out: DiaAgenda[] = [];
  const hoje = diaLocal(aPartirDe);
  for (let d = 0; d < dias; d++) {
    const dia = diaLocal(new Date(ms(hoje + "T12:00:00-03:00") + d * 24 * 3600000).toISOString());
    const meio = dia + "T12:00:00-03:00";
    if (!closer.dias.includes(diaSemana(meio)) || !(r.diasDeCall || [1, 2, 3, 4, 5]).includes(diaSemana(meio))) continue;
    const slots: Slot[] = [];
    for (const [a, b] of closer.janelas)
      for (let m = minutos(a); m + closer.duracaoMin <= minutos(b); m += closer.duracaoMin) {
        const iso = emLocal(dia, m);
        slots.push({ inicio: iso, ocupado: conflito(leads, iso, closer) });
      }
    out.push({ dia, nome: new Date(meio).toLocaleDateString("pt-BR", { timeZone: "America/Fortaleza", weekday: "short", day: "2-digit", month: "2-digit" }), slots });
  }
  return out;
}
