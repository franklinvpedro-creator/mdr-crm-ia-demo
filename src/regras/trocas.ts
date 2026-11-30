/**
 * Troca automática de SDR (reunião de 13/11). Funções puras.
 *
 * Decisão do Pedro: troca depois de 8 follow-ups sem resposta ou de 7 dias sem
 * a SDR chamar o lead, o que vier primeiro.
 * Propostas (validar): a troca por follow-ups acontece no dia seguinte ao 8º;
 * cada lead troca uma vez só; na segunda vez por follow-ups o lead vai para o
 * Banco; na segunda vez por falta de contato, o gestor decide. O destino é a
 * outra SDR com mais folga na capacidade, nunca a mesma.
 * Autor: Pedro.
 */
import type { Evento, Lead, Regua } from "../modelo";
import { EQUIPE, REGUA } from "../config";
import { aplicarEvento, horas, iniciarLead, ms } from "./motor";
import { followups } from "./metricas";

export type MotivoTroca = "followups" | "sem_contato";
export const NOME_MOTIVO: Record<MotivoTroca, string> = {
  followups: "follow-ups sem resposta",
  sem_contato: "dias sem a SDR chamar",
};
export type Troca = {
  lead: Lead;
  de: string;
  /** SDR que recebe. Null quando o lead vai para o Banco. */
  para: string | null;
  motivo: MotivoTroca;
  /** Quando a condição bateu. */
  desde: string;
  /** Follow-ups sem resposta ou dias sem chamar. */
  quantidade: number;
  banco: boolean;
};
/** Segunda vez sem chamar: o gestor decide (sem troca automática). */
export type Decisao = { lead: Lead; sdr: string; dias: number };
/** Já bateu os 8 follow-ups hoje: troca no dia seguinte. */
export type Agendada = { lead: Lead; sdr: string; em: string };

/** Estágios em que a SDR ainda precisa trabalhar o lead. */
export const ETAPAS_TROCA = ["novo", "contatado", "respondido", "qualificacao", "no-show"];
const SDRS = () => EQUIPE.filter((e) => e.papel === "sdr");
const ENCERRADAS = ["vendido", "perdido", "desqualificado", "agora_nao", "banco", "nao_contatar"];

export const trocasFeitas = (l: Lead) => l.eventos.filter((e) => e.tipo === "troca_sdr" && !e.payload?.banco);
export const ultimaTroca = (l: Lead) => trocasFeitas(l).at(-1) || null;
export const nomeSdr = (id: string) => EQUIPE.find((e) => e.id === id)?.nome || id;
export const primeiroNome = (id: string) => nomeSdr(id).split(" ")[0];

/* ---------- Capacidade ---------- */
export const ativo = (l: Lead) => !l.nao_contatar && !ENCERRADAS.includes(l.etapa);
export const capacidadeDe = (sdrId: string, r: Regua = REGUA) => r.capacidade?.[sdrId] ?? r.capacidade?.padrao ?? 60;
export const cargaDe = (leads: Lead[], sdrId: string) => leads.filter((l) => l.sdr_id === sdrId && ativo(l)).length;
export function capacidades(leads: Lead[], r: Regua = REGUA) {
  return SDRS().map((s) => {
    const carga = cargaDe(leads, s.id),
      capacidade = capacidadeDe(s.id, r);
    return { sdr: s.id, nome: s.nome, carga, capacidade, folga: capacidade - carga, pct: Math.round((100 * carga) / capacidade) };
  });
}

/* ---------- Contagens ---------- */
/** Follow-ups feitos desde a última resposta do lead (ou desde a última troca). */
export function followupsSemResposta(l: Lead, r: Regua = REGUA, agora: string = r.agora) {
  const fus = followups(l, { ...r, agora }, true).filter((f) => f.feito);
  const quando = (dia: number) =>
    l.eventos.filter((e) => e.payload?.followup_dia === dia).map((e) => e.em).sort().at(-1) || null;
  const datas = fus.map((f) => quando(f.dia)).filter((x): x is string => !!x).sort();
  return { quantidade: fus.length, ultimo: datas.at(-1) || null, oitavo: datas[(r.troca?.followupsSemResposta ?? 8) - 1] || null };
}
/**
 * Dias sem a SDR chamar, contando do último contato da SDR, da última troca ou
 * da entrada do lead, o que for mais recente.
 */
export function diasSemChamar(l: Lead, agora: string = REGUA.agora): number {
  const contato = l.eventos
    .filter((e) => e.autor.papel === "sdr" && e.direcao === "saida" && ["mensagem", "audio", "ligacao"].includes(e.tipo))
    .at(-1)?.em;
  const marcos = [l.created_at, contato, ultimaTroca(l)?.em].filter((x): x is string => !!x);
  const desde = marcos.sort((a, b) => ms(a) - ms(b)).at(-1)!;
  return Math.max(0, horas(desde, agora) / 24);
}
/** Lead com call futura marcada não troca: a SDR está esperando a call. */
const temCallFutura = (l: Lead, agora: string) => l.calls.some((c) => c.status === "agendada" && ms(c.inicio) >= ms(agora));

/* ---------- Regra ---------- */
export function trocasDevidas(
  leads: Lead[],
  agora: string = REGUA.agora,
  r: Regua = REGUA,
  ignorar: Set<string> = new Set(),
  incluirAcumulo = false,
): { trocas: Troca[]; acumulo: Troca[]; decisoes: Decisao[]; agendadas: Agendada[] } {
  const regra = r.troca;
  const trocas: Troca[] = [],
    acumulo: Troca[] = [],
    decisoes: Decisao[] = [],
    agendadas: Agendada[] = [];
  if (!regra) return { trocas, acumulo, decisoes, agendadas };
  const vigencia = regra.vigencia ? ms(regra.vigencia) : -Infinity;
  const carga = new Map(SDRS().map((s) => [s.id, cargaDe(leads, s.id)]));
  const ordem = [...leads].sort((a, b) => ms(a.created_at) - ms(b.created_at));
  for (const l of ordem) {
    if (ignorar.has(l.id) || l.nao_contatar || !ETAPAS_TROCA.includes(l.etapa) || temCallFutura(l, agora)) continue;
    const ja = trocasFeitas(l).length;
    const fu = followupsSemResposta(l, r, agora);
    let motivo: MotivoTroca | null = null,
      desde = "",
      quantidade = 0,
      vence = 0;
    if (fu.quantidade >= regra.followupsSemResposta && fu.oitavo) {
      vence = ms(fu.oitavo) + 24 * 3600000;
      if (vence <= ms(agora)) {
        motivo = "followups";
        desde = fu.oitavo;
        quantidade = fu.quantidade;
      } else {
        agendadas.push({ lead: l, sdr: l.sdr_id, em: new Date(vence).toISOString() });
        continue;
      }
    } else {
      const dias = diasSemChamar(l, agora);
      if (dias >= regra.diasSemContato) {
        motivo = "sem_contato";
        quantidade = Math.floor(dias);
        desde = new Date(ms(agora) - dias * 24 * 3600000).toISOString();
        vence = ms(desde) + regra.diasSemContato * 24 * 3600000;
      }
    }
    if (!motivo) continue;
    if (ja >= 1) {
      if (motivo === "followups")
        trocas.push({ lead: l, de: l.sdr_id, para: null, motivo, desde, quantidade, banco: true });
      else decisoes.push({ lead: l, sdr: l.sdr_id, dias: quantidade });
      continue;
    }
    // Atrasado antes da regra existir: vira acúmulo, que o gestor redistribui de uma vez.
    const atrasadoAntes = vence < vigencia;
    if (atrasadoAntes && !incluirAcumulo) {
      acumulo.push({ lead: l, de: l.sdr_id, para: null, motivo, desde, quantidade, banco: false });
      continue;
    }
    // Destino: outra SDR com mais folga; empate segue a ordem da equipe.
    const candidatas = SDRS()
      .filter((s) => s.id !== l.sdr_id)
      .map((s) => ({ id: s.id, folga: capacidadeDe(s.id, r) - (carga.get(s.id) || 0) }))
      .filter((s) => s.folga > 0)
      .sort((a, b) => b.folga - a.folga);
    const para = candidatas[0]?.id;
    if (!para) {
      decisoes.push({ lead: l, sdr: l.sdr_id, dias: Math.floor(diasSemChamar(l, agora)) });
      continue;
    }
    carga.set(para, (carga.get(para) || 0) + 1);
    carga.set(l.sdr_id, (carga.get(l.sdr_id) || 0) - 1);
    trocas.push({ lead: l, de: l.sdr_id, para, motivo, desde, quantidade, banco: false });
  }
  return { trocas, acumulo, decisoes, agendadas };
}

/** Texto da troca, como aparece na conversa e no histórico. */
export function textoTroca(t: Troca): string {
  const qual = t.motivo === "followups" ? `${t.quantidade} follow-ups sem resposta` : `${t.quantidade} dias sem a SDR chamar`;
  if (t.banco) return `Lead foi para o Banco: ${qual}, depois de já ter passado por outra SDR.`;
  return `Lead passou da ${primeiroNome(t.de)} para a ${primeiroNome(t.para!)}: ${qual}.`;
}
export function eventoTroca(t: Troca, agora: string = REGUA.agora): Evento {
  const n = t.lead.eventos.filter((e) => e.tipo === "troca_sdr").length + 1;
  return {
    id: `troca-${t.lead.id}-${n}`,
    lead_id: t.lead.id,
    tipo: "troca_sdr",
    em: agora,
    canal: "sistema",
    direcao: "interno",
    autor: { id: "sistema", nome: "Sistema", papel: "sistema" },
    texto: textoTroca(t),
    payload: { de: t.de, para: t.para, motivo: t.motivo, desde: t.desde, quantidade: t.quantidade, banco: t.banco },
  };
}
/** Aplica as trocas devidas e devolve a lista nova e o que foi feito. */
export function aplicarTrocas(
  leads: Lead[],
  agora: string = REGUA.agora,
  r: Regua = REGUA,
  ignorar: Set<string> = new Set(),
  incluirAcumulo = false,
) {
  const { trocas, acumulo, decisoes, agendadas } = trocasDevidas(leads, agora, r, ignorar, incluirAcumulo);
  if (!trocas.length) return { leads, trocas, acumulo, decisoes, agendadas };
  const porId = new Map(trocas.map((t) => [t.lead.id, t]));
  const novos = leads.map((l) => {
    const t = porId.get(l.id);
    return t ? aplicarEvento(l, eventoTroca(t, agora), { ...r, agora: ms(agora) > ms(r.agora) ? agora : r.agora }) : l;
  });
  return { leads: novos, trocas, acumulo, decisoes, agendadas };
}
/** Trocas que já aconteceram (para o painel e a Prospecção). */
export function historicoTrocas(leads: Lead[]) {
  return leads.flatMap((l) =>
    l.eventos
      .filter((e) => e.tipo === "troca_sdr")
      .map((e) => ({ lead: l, em: e.em, de: e.payload?.de as string, para: (e.payload?.para as string) || null, motivo: e.payload?.motivo as MotivoTroca, quantidade: Number(e.payload?.quantidade) || 0, banco: !!e.payload?.banco, texto: e.texto })),
  );
}

/**
 * Desfaz a última troca do lead (gestor manteve com a SDR anterior): refaz o
 * lead a partir dos eventos, sem a troca. Só vale se a troca foi o último evento.
 */
export function desfazerTroca(l: Lead, r: Regua = REGUA): Lead {
  const ultimo = l.eventos.at(-1);
  if (!ultimo || ultimo.tipo !== "troca_sdr") throw new Error("Já teve ação depois da troca. Mude a SDR pela ficha.");
  const { eventos, historico: _h, etapa: _e, etapa_desde: _d, ultimo_contato: _u, primeiro_contato: _p, primeira_resposta: _r, calls: _c, formulario: _f, bant_fora: _b, requalificado: _q, nao_contatar: _n, analise: _a, sugestao: _s, revisao: _v, edicoes: _ed, motivo_perda: _m, data_retorno: _dr, recebido: _rc, pagamentos: _pg, ...meta } = l;
  const seed = { ...meta, sdr_id: (ultimo.payload?.de as string) || l.sdr_id, eventos: [] as Evento[] };
  return eventos.slice(0, -1).reduce((x, e) => aplicarEvento(x, e, r), iniciarLead(seed));
}
