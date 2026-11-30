/**
 * Origem automática do lead e eventos pro Meta (simulação da API de
 * Conversões). Funções puras, sem rede. Tráfego e orgânico nunca se misturam.
 * Autor: Pedro.
 */
import type { Lead } from "../modelo";
import { ORIGENS } from "../config";

export const REVISAR = "Revisar origem";
/** Lista fechada. "Revisar origem" só aparece em origem antiga que não bateu. */
export const ORIGENS_V2 = ORIGENS.filter((o) => o !== REVISAR);
export type Utm = { source?: string; medium?: string; campaign?: string; content?: string };
export type Publicacao = { tipo: "post" | "reel" | "anuncio" | "live"; id?: string; ad_id?: string };
/** O que se sabe de onde o lead veio, no momento em que ele chega. */
export type Chegada = {
  utm?: Utm;
  ad_id?: string;
  ref?: string;
  /** Comentário que virou DM: em qual publicação. */
  publicacao?: Publicacao;
  /** Lista importada: a SDR escolhe a origem da lista. */
  origem_lista?: string;
};
export type Origem = { origem: string; sub_origem?: string };

const PAGOS = new Set(["paid", "cpc", "ppc", "cpm", "paid_social", "paidsocial", "ads", "pago"]);
/** UTM de mídia paga: medium pago, ou source de anúncio do Meta ou do Google. */
export const utmPaga = (u?: Utm) =>
  !!u &&
  (PAGOS.has((u.medium || "").toLowerCase()) ||
    /^(meta_ads|facebook_ads|instagram_ads|google_ads|fb_ads|ig_ads)$/i.test(u.source || ""));

/**
 * Regra da origem automática. Anúncio (UTM paga, ad_id, comentário em anúncio)
 * vence tudo; depois comentário orgânico ou de live; depois ref; por fim a
 * origem da lista. Sem nada disso, null: lead sem origem não salva.
 */
export function origemDoLead(c: Chegada): Origem | null {
  if (utmPaga(c.utm)) return { origem: "Tráfego", sub_origem: c.utm?.campaign || c.utm?.source };
  if (c.ad_id) return { origem: "Tráfego", sub_origem: `Anúncio de Direct ${c.ad_id}` };
  if (c.publicacao?.tipo === "anuncio")
    return { origem: "Tráfego", sub_origem: `Comentário no anúncio ${c.publicacao.ad_id || c.publicacao.id || ""}`.trim() };
  if (c.publicacao?.tipo === "post" || c.publicacao?.tipo === "reel")
    return { origem: "Instagram orgânico", sub_origem: `Comentário no ${c.publicacao.tipo} ${c.publicacao.id || ""}`.trim() };
  if (c.publicacao?.tipo === "live") return { origem: "MDR Talk", sub_origem: `Comentário na live ${c.publicacao.id || ""}`.trim() };
  const ref = (c.ref || "").toLowerCase();
  const emb = ref.match(/^emb_([a-z0-9_-]+)$/);
  if (emb) return { origem: "Embaixador", sub_origem: emb[1] };
  if (ref === "bio" || ref === "story") return { origem: "Instagram orgânico", sub_origem: ref === "bio" ? "Link da bio" : "Story" };
  // Raio-X automático: o link do diagnóstico leva ref=raiox (fase 9).
  if (ref === "raiox") return { origem: "Instagram orgânico", sub_origem: "Raio-X" };
  if (c.origem_lista && ORIGENS_V2.includes(c.origem_lista)) return { origem: c.origem_lista };
  return null;
}

/** Origem antiga em texto livre (seed) para a lista fechada. */
const CONVERSAO: Record<string, Origem> = {
  "instagram orgânico": { origem: "Instagram orgânico" },
  "direct (social seller)": { origem: "Instagram orgânico", sub_origem: "Direct social seller" },
  "tráfego": { origem: "Tráfego" },
  "mdr talk": { origem: "MDR Talk" },
  "indicação": { origem: "Indicação" },
  "e-mail": { origem: "E-mail" },
  "whatsapp api": { origem: "WhatsApp", sub_origem: "WhatsApp API" },
  whatsapp: { origem: "WhatsApp" },
  embaixador: { origem: "Embaixador" },
  evento: { origem: "Evento" },
  "mesa redonda": { origem: "Mesa", sub_origem: "Mesa Redonda" },
  mesa: { origem: "Mesa" },
  "lead perdido": { origem: "Lead Perdido" },
};
export function converterOrigemAntiga(texto: string): Origem & { origem_revisar?: boolean } {
  const c = CONVERSAO[texto.trim().toLowerCase()];
  if (c) return c;
  // Raio-X e outras antigas podem ser pago ou orgânico: quem decide é a SDR.
  return { origem: REVISAR, sub_origem: texto.trim() || undefined, origem_revisar: true };
}
/** Lead sem origem não salva. */
export function validarOrigem(origem: string | undefined | null) {
  if (!origem || !origem.trim()) throw new Error("Escolha a origem do lead antes de salvar.");
  if (!ORIGENS.includes(origem)) throw new Error(`Origem fora da lista: ${origem}.`);
}

/* ---------- Eventos pro Meta (API de Conversões, simulação) ---------- */
export type TipoEventoMeta = "Qualificado" | "Call marcada" | "Venda";
export const NOME_META: Record<TipoEventoMeta, string> = { Qualificado: "Lead", "Call marcada": "Schedule", Venda: "Purchase" };
export type EventoMeta = {
  id: string;
  lead_id: string;
  nome: string;
  tipo: TipoEventoMeta;
  /** Nome do evento padrão do Meta. */
  evento: string;
  em: string;
  origem: string;
  sub_origem?: string;
  utm?: Utm;
  ad_id?: string;
  valor?: number;
  status: "pronto pra enviar (simulação)";
};
/**
 * Eventos de lead de Tráfego: virou Qualificado, marcou call ou comprou. Um
 * por tipo e lead (o id é lead + tipo, então nunca duplica). Orgânico não gera.
 */
export function eventosMeta(leads: Lead[]): EventoMeta[] {
  const out: EventoMeta[] = [];
  for (const l of leads) {
    if (l.origem !== "Tráfego") continue;
    const base = {
      lead_id: l.id,
      nome: l.nome,
      origem: l.origem,
      sub_origem: l.sub_origem,
      utm: l.utm,
      ad_id: l.ad_id,
      status: "pronto pra enviar (simulação)" as const,
    };
    const add = (tipo: TipoEventoMeta, em: string | undefined, valor?: number) => {
      if (!em || out.some((x) => x.id === `${l.id}-${tipo}`)) return;
      out.push({ ...base, id: `${l.id}-${tipo}`, tipo, evento: NOME_META[tipo], em, ...(valor !== undefined ? { valor } : {}) });
    };
    add("Qualificado", l.historico.find((h) => h.para === "qualificacao")?.em);
    add("Call marcada", l.eventos.find((e) => e.tipo === "agenda")?.em);
    if (l.pagamentos.length) add("Venda", l.pagamentos[0].em, l.pagamentos.reduce((n, p) => n + p.valor, 0));
  }
  return out.sort((a, b) => a.em.localeCompare(b.em));
}

/** Leads, calls e vendas por origem, para o Painel. */
export function porOrigem(leads: Lead[]) {
  return ORIGENS.map((o) => {
    const ls = leads.filter((l) => l.origem === o);
    return {
      origem: o,
      leads: ls.length,
      calls: ls.filter((l) => l.calls.length).length,
      vendas: ls.filter((l) => l.pagamentos.length).length,
    };
  }).filter((x) => x.leads > 0);
}
