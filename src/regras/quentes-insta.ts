/**
 * Quentes do Insta: sinais de interesse no Instagram, ligados ao lead pelo @.
 * Comentou nos últimos 7 dias, comentou na live, respondeu story, mandou DM.
 * Funções puras.
 * Autor: Pedro.
 */
import type { Lead } from "../modelo";
import { REGUA } from "../config";
import { ms } from "./motor";
import { INSTAGRAM, type DadosInstagram } from "./instagram";

const DIA = 86400000;
export type SinalInsta = { tipo: "comentario" | "live" | "story" | "dm"; pontos: number; em: string; motivo: string };
export const PONTOS_INSTA: Record<SinalInsta["tipo"], number> = { comentario: 2, story: 2, live: 3, dm: 3 };
const diaLocal = (iso: string) => new Date(ms(iso) - 3 * 3600000).toISOString().slice(0, 10);
/** "hoje", "ontem", "há 3 dias". */
export function quandoRelativo(iso: string, agora: string = REGUA.agora) {
  const d = Math.round((ms(diaLocal(agora) + "T12:00:00Z") - ms(diaLocal(iso) + "T12:00:00Z")) / DIA);
  return d <= 0 ? "hoje" : d === 1 ? "ontem" : `há ${d} dias`;
}
/** Um sinal por tipo (o mais recente) nos últimos 7 dias. Não contatar não entra. */
export function sinaisInstagram(l: Lead, d: DadosInstagram = INSTAGRAM, agora: string = REGUA.agora): SinalInsta[] {
  if (!l.instagram || l.nao_contatar) return [];
  const eu = l.instagram.toLowerCase();
  const recente = (em: string) => ms(em) <= ms(agora) && ms(agora) - ms(em) <= 7 * DIA;
  const achados: SinalInsta[] = [];
  for (const c of d.comentarios) {
    if (c.instagram.toLowerCase() !== eu || !recente(c.em)) continue;
    const p = d.publicacoes.find((x) => x.id === c.publicacao_id);
    const tipo = p?.tipo === "live" ? "live" : "comentario";
    const onde = p?.tipo === "live" ? "na live" : p?.tipo === "anuncio" ? "no anúncio" : p?.tipo === "reel" ? "no reel" : "no post";
    achados.push({ tipo, pontos: PONTOS_INSTA[tipo], em: c.em, motivo: `comentou ${onde} ${quandoRelativo(c.em, agora)}` });
  }
  for (const i of d.interacoes) {
    if (i.instagram.toLowerCase() !== eu || !recente(i.em)) continue;
    achados.push({
      tipo: i.tipo,
      pontos: PONTOS_INSTA[i.tipo],
      em: i.em,
      motivo: `${i.tipo === "story" ? "respondeu story" : "mandou DM"} ${quandoRelativo(i.em, agora)}`,
    });
  }
  const porTipo = new Map<string, SinalInsta>();
  for (const s of achados.sort((a, b) => ms(b.em) - ms(a.em))) if (!porTipo.has(s.tipo)) porTipo.set(s.tipo, s);
  return [...porTipo.values()].sort((a, b) => b.pontos - a.pontos || ms(b.em) - ms(a.em));
}
export const pontosInstagram = (l: Lead, d: DadosInstagram = INSTAGRAM, agora: string = REGUA.agora) =>
  sinaisInstagram(l, d, agora).reduce((n, s) => n + s.pontos, 0);
const ENCERRADAS = ["vendido", "perdido", "desqualificado", "nao_contatar"];
/** Lista do dia: leads com algum sinal do Instagram, do mais quente para o menos. */
export function quentesDoInsta(leads: Lead[], d: DadosInstagram = INSTAGRAM, agora: string = REGUA.agora) {
  return leads
    .filter((l) => !l.nao_contatar && !ENCERRADAS.includes(l.etapa))
    .map((l) => ({ lead: l, sinais: sinaisInstagram(l, d, agora), pontos: pontosInstagram(l, d, agora) }))
    .filter((x) => x.pontos > 0)
    .sort((a, b) => b.pontos - a.pontos || a.lead.nome.localeCompare(b.lead.nome));
}
