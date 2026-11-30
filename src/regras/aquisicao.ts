/**
 * Aquisição e operação (reunião de 13/11, itens 15 e 19): leads, calls e
 * vendas por campanha e conteúdo, publicações com melhor resultado e a
 * operação de cada SDR nos últimos 7 dias. Funções puras.
 * Autor: Pedro.
 */
import type { Lead } from "../modelo";
import { REGUA } from "../config";
import { ms } from "./motor";
import { INSTAGRAM, type DadosInstagram } from "./instagram";

const DIA = 86400000;
const PREFIXOS: [RegExp, string][] = [
  [/^(emb|men|tools)_/, "Indicação com código"],
  [/^ss_/, "Social Seller"],
  [/^raiox/, "Raio-X"],
  [/^(bio|story|live|post|reel)/, "Instagram"],
];
/** Campanha e conteúdo do lead: UTM, anúncio, código do link ou detalhe da origem. */
export function campanhaDoLead(l: Lead): { campanha: string; conteudo: string } | null {
  if (l.utm?.campaign) return { campanha: l.utm.campaign, conteudo: l.utm.content || "Sem conteúdo" };
  if (l.ad_id) return { campanha: `Anúncio ${l.ad_id}`, conteudo: "Anúncio do Meta" };
  if (l.ref) {
    const r = l.ref.toLowerCase();
    return { campanha: PREFIXOS.find(([re]) => re.test(r))?.[1] || "Link com código", conteudo: `ref=${l.ref}` };
  }
  if (l.sub_origem) return { campanha: "Sem campanha", conteudo: l.sub_origem };
  return null;
}
export type LinhaCampanha = { origem: string; campanha: string; conteudo: string; leads: number; calls: number; vendas: number; melhor?: boolean };
/** Por campanha e conteúdo: vendas, depois calls, depois leads. A primeira com venda ou call é a de melhor resultado. */
export function porCampanha(leads: Lead[]): LinhaCampanha[] {
  const mapa = new Map<string, LinhaCampanha>();
  for (const l of leads) {
    const c = campanhaDoLead(l);
    if (!c) continue;
    const chave = `${l.origem}|${c.campanha}|${c.conteudo}`;
    const linha = mapa.get(chave) || { origem: l.origem, ...c, leads: 0, calls: 0, vendas: 0 };
    linha.leads++;
    if (l.calls.length) linha.calls++;
    if (l.pagamentos.length) linha.vendas++;
    mapa.set(chave, linha);
  }
  const out = [...mapa.values()].sort(
    (a, b) => b.vendas - a.vendas || b.calls - a.calls || b.leads - a.leads || a.campanha.localeCompare(b.campanha),
  );
  if (out[0] && (out[0].vendas || out[0].calls)) out[0] = { ...out[0], melhor: true };
  return out;
}
export const semCampanha = (leads: Lead[]) => leads.filter((l) => !campanhaDoLead(l)).length;

export type LinhaPost = { id: string; tipo: string; titulo: string; em: string; comentarios: number; leads: number; calls: number; vendas: number };
/** Publicação do Instagram: comentários e o que os comentaristas que viraram lead fizeram. */
export function resultadoPorPost(leads: Lead[], d: DadosInstagram = INSTAGRAM): LinhaPost[] {
  return d.publicacoes
    .map((p) => {
      const handles = new Set(d.comentarios.filter((c) => c.publicacao_id === p.id).map((c) => c.instagram.toLowerCase()));
      const ls = leads.filter((l) => l.instagram && handles.has(l.instagram.toLowerCase()));
      return {
        id: p.id,
        tipo: p.tipo,
        titulo: p.titulo,
        em: p.em,
        comentarios: d.comentarios.filter((c) => c.publicacao_id === p.id).length,
        leads: ls.length,
        calls: ls.filter((l) => l.calls.length).length,
        vendas: ls.filter((l) => l.pagamentos.length).length,
      };
    })
    .sort((a, b) => b.vendas - a.vendas || b.calls - a.calls || b.leads - a.leads || b.comentarios - a.comentarios);
}

const mediana = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b),
    m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
};
export type LinhaOperacao = {
  sdr: string;
  recebidos: number;
  contatos: number;
  /** Mediana, em minutos, da entrada ao primeiro contato. */
  primeiraResposta: number | null;
  /** % dos recebidos com primeiro contato em até 5 min. */
  em5min: number | null;
  perdas: number;
  /** Etapa onde mais perdeu, com a quantidade. */
  etapaPerda: { etapa: string; n: number } | null;
};
/** Operação de cada SDR nos últimos 7 dias; perdas contam a base inteira. */
export function operacaoPorSdr(leads: Lead[], sdrs: string[], agora: string = REGUA.agora): LinhaOperacao[] {
  const desde = ms(agora) - 7 * DIA;
  const na = (em: string) => ms(em) > desde && ms(em) <= ms(agora);
  return sdrs.map((sdr) => {
    const meus = leads.filter((l) => l.sdr_id === sdr);
    const recebidos = meus.filter((l) => na(l.created_at));
    const tempos = recebidos.filter((l) => l.primeiro_contato).map((l) => (ms(l.primeiro_contato!) - ms(l.created_at)) / 60000);
    const contatos = leads
      .flatMap((l) => l.eventos)
      .filter((e) => e.autor.id === sdr && e.direcao === "saida" && ["mensagem", "audio", "ligacao"].includes(e.tipo) && na(e.em)).length;
    const perdidos = meus.filter((l) => l.etapa === "perdido");
    const porEtapa = new Map<string, number>();
    for (const l of perdidos) {
      const de = [...l.historico].reverse().find((h) => h.para === "perdido")?.de || "novo";
      porEtapa.set(de, (porEtapa.get(de) || 0) + 1);
    }
    const top = [...porEtapa.entries()].sort((a, b) => b[1] - a[1])[0];
    return {
      sdr,
      recebidos: recebidos.length,
      contatos,
      primeiraResposta: mediana(tempos.map(Math.round)),
      em5min: recebidos.length ? Math.round((tempos.filter((t) => t <= 5).length / recebidos.length) * 100) : null,
      perdas: perdidos.length,
      etapaPerda: top ? { etapa: top[0], n: top[1] } : null,
    };
  });
}
