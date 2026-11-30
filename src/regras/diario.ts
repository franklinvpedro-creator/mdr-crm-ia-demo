import type { Lead } from "../modelo";
import { EQUIPE, REGUA } from "../config";
import {
  filtrar,
  mediana,
  percentual,
  followups,
  parado,
  type Filtros,
} from "./metricas";
import { horas, ms } from "./motor";
const diaLocal = (iso: string) =>
  new Date(ms(iso) - 3 * 3600000).toISOString().slice(0, 10);
export function diario(leads: Lead[], f: Filtros, dia: string) {
  const base = filtrar(leads, f);
  return EQUIPE.filter((s) => s.papel === "sdr" && (f.sdr === "todos" || s.id === f.sdr)).map((s) => {
    const ls = base.filter((l) => l.sdr_id === s.id),
      eventos = ls
        .flatMap((l) => l.eventos)
        .filter((e) => diaLocal(e.em) === dia),
      rs = ls
        .filter((l) => l.primeiro_contato && diaLocal(l.created_at) === dia)
        .map((l) => horas(l.created_at, l.primeiro_contato!) * 60),
      fus = ls
        .flatMap((l) => followups(l, REGUA, true))
        .filter((x) => x.devido && diaLocal(x.em) === dia);
    return {
      ...s,
      mensagens: eventos.filter(
        (e) => e.direcao === "saida" && ["mensagem", "audio"].includes(e.tipo),
      ).length,
      ativas: new Set(
        eventos
          .filter((e) => ["mensagem", "audio", "ligacao"].includes(e.tipo))
          .map((e) => e.lead_id),
      ).size,
      ligacoes: eventos.filter((e) => e.tipo === "ligacao").length,
      atendidas: eventos.filter((e) => e.tipo === "ligacao" && e.atendida)
        .length,
      respostaMediana: mediana(rs),
      respostaRapida: percentual(rs.filter((n) => n <= 5).length, rs.length),
      followFeito: fus.filter((x) => x.feito).length,
      followDevido: fus.length,
      parados: ls.filter((l) => parado(l)).length,
    };
  });
}
export function diasDisponiveis(leads: Lead[]) {
  return [
    ...new Set([
      REGUA.agora.slice(0, 10),
      ...leads.flatMap((l) => l.eventos.map((e) => diaLocal(e.em))),
    ]),
  ]
    .sort()
    .reverse();
}
