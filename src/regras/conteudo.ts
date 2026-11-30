/**
 * Post que bombou vira anúncio: ranking semanal dos reels por engajamento
 * sobre alcance (quem pula menos nos 3 primeiros segundos sobe), com filtro de
 * vídeo de terceiro sem autorização e alerta de texto que não pode ir pro
 * anúncio. Sugere o anúncio com a mesma peça. Nada é publicado.
 * Autor: Pedro.
 */
import { REGUA } from "../config";
import { ms } from "./motor";
import { avisoLinguagem } from "./scripts";
import { LINK_FORMULARIO } from "./instagram";
import dados from "../dados/conteudo.json";

export type Reel = {
  id: string;
  titulo: string;
  legenda: string;
  publicado_em: string;
  alcance: number;
  salvos: number;
  compartilhamentos: number;
  comentarios: number;
  /** % de quem pula nos 3 primeiros segundos. */
  pula3s: number;
  /** Tem convidado ou vídeo de terceiro. */
  terceiro: boolean;
  autorizacao: boolean;
};
export const REELS = dados as Reel[];
export const FRASE_BLACK =
  "Aproveite a nossa BLACK NOVEMBER e tenha a melhor negociação para pertencer ao maior movimento antiplantão do Brasil.";

export type Alerta = { tipo: "promessa" | "comenta"; texto: string; trecho: string };
const RE_COMENTA = /[Cc]oment[ae]\s+["“']?[A-Z0-9-]{2,}/;
/** O que tem de sair do texto antes de virar anúncio. */
export function alertasDoTexto(t: string): Alerta[] {
  const out: Alerta[] = avisoLinguagem(t).map((a) => ({
    tipo: "promessa" as const,
    texto: `${a.rotulo}: tirar do texto do anúncio`,
    trecho: a.trecho,
  }));
  const c = t.match(RE_COMENTA);
  if (c) out.push({ tipo: "comenta", texto: "Pedido de comentário (“comenta X”): tirar do texto do anúncio", trecho: c[0] });
  return out;
}
/** Engajamento por alcance, descontado de quem pula nos 3 primeiros segundos. */
export const pontuacao = (r: Reel) =>
  ((r.salvos + r.compartilhamentos + r.comentarios) / Math.max(1, r.alcance)) * (1 - r.pula3s / 100);

export type ItemRanking = { reel: Reel; pontos: number; alertas: Alerta[] };
/**
 * Ranking da semana (últimos 7 dias). Vídeo de terceiro sem autorização fica
 * fora; promessa ou "comenta X" viram alerta, sem tirar do ranking.
 */
export function rankingSemanal(reels: Reel[] = REELS, agora: string = REGUA.agora) {
  const semana = reels.filter((r) => ms(r.publicado_em) <= ms(agora) && ms(agora) - ms(r.publicado_em) <= 7 * 86400000);
  const fora = semana.filter((r) => r.terceiro && !r.autorizacao);
  const ranking: ItemRanking[] = semana
    .filter((r) => !(r.terceiro && !r.autorizacao))
    .map((r) => ({ reel: r, pontos: pontuacao(r), alertas: alertasDoTexto(`${r.titulo}. ${r.legenda}`) }))
    .sort((a, b) => b.pontos - a.pontos);
  return { ranking, fora, top3: ranking.slice(0, 3) };
}

export const utmAnuncio = (id: string) => ({ utm_source: "meta", utm_medium: "paid", utm_campaign: "post-bombou", utm_content: id });
export const linkAnuncio = (id: string) =>
  `${LINK_FORMULARIO}?${Object.entries(utmAnuncio(id))
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join("&")}`;
export type StatusAnuncio = "Aguardando aprovação" | "Aprovado: sobe pausado";
export type AnuncioSugerido = { reel: Reel; copy: string; link: string; status: StatusAnuncio; alertas: Alerta[] };
/** Cartão do anúncio: mesmo vídeo, copy editável começando pela frase da Black November. */
export function anuncioSugerido(item: ItemRanking): AnuncioSugerido {
  return {
    reel: item.reel,
    copy: `${FRASE_BLACK}\n\n${item.reel.titulo}.`,
    link: linkAnuncio(item.reel.id),
    status: "Aguardando aprovação",
    alertas: item.alertas,
  };
}
