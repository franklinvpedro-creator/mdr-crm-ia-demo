/**
 * Instagram: comentário com palavra-chave vira DM de texto fixo (sem IA),
 * respeitando as regras da resposta privada, e sinais de interesse do
 * Instagram que esquentam o lead. Funções puras; nada é enviado.
 * Regras da plataforma: 1 resposta privada por comentário, em até 7 dias;
 * em live, só durante a transmissão.
 * Autor: Pedro.
 */
import type { Lead, SeedLead } from "../modelo";
import { REGUA } from "../config";
import { ms } from "./motor";
import { origemDoLead, type Publicacao } from "./origem";
import dados from "../dados/instagram.json";

export type Pub = Publicacao & { id: string; titulo: string; em: string; encerrada_em?: string | null };
export type Comentario = { id: string; publicacao_id: string; instagram: string; texto: string; em: string; dm_enviada?: boolean };
export type Interacao = { instagram: string; tipo: "story" | "dm"; em: string; texto: string };
export type DadosInstagram = { publicacoes: Pub[]; comentarios: Comentario[]; interacoes: Interacao[] };
export const INSTAGRAM = dados as DadosInstagram;

const DIA = 86400000;
export const PALAVRAS = ["RAIOX", "NATAL", "MDR"] as const;
export type Palavra = (typeof PALAVRAS)[number];
/** Formulário fictício: o link nunca é aberto pela demonstração. */
export const LINK_FORMULARIO = "https://formulario.mdr.exemplo/bant";
/** Texto fixo por palavra-chave. Sem promessa, sem urgência, sem IA. */
export const TEXTO_DM: Record<Palavra, string> = {
  RAIOX: "Oi! Aqui é do MDR. Como você pediu, este é o link do Raio-X do seu perfil: {link}. Leva uns 3 minutos.",
  NATAL: "Oi! Aqui é do MDR. Como você pediu, este é o link do material de fim de ano sobre agenda no consultório: {link}.",
  MDR: "Oi! Aqui é do MDR. Como você pediu, este é o link do formulário pra gente entender seu momento: {link}.",
};
const norm = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toUpperCase();
/** Palavra-chave do comentário, como palavra inteira (RAIO-X conta como RAIOX). */
export function palavraChave(texto: string): Palavra | null {
  const t = norm(texto).replace(/RAIO[\s-]?X/g, "RAIOX");
  return PALAVRAS.find((p) => new RegExp(`(^|[^A-Z0-9])${p}([^A-Z0-9]|$)`).test(t)) || null;
}
/** Código do link: publicação + palavra. A origem vem da publicação. */
export const refDoComentario = (c: Comentario, p: Pub, kw: Palavra) => `ig_${p.id.toLowerCase()}_${kw.toLowerCase()}`;

export type MotivoRecusa = "fora dos 7 dias" | "live encerrada" | "já recebeu DM" | "sem palavra-chave";
export type DecisaoDm =
  | { tipo: "dm"; palavra: Palavra; ref: string; texto: string; link: string }
  | { tipo: "recusa"; motivo: MotivoRecusa };

/**
 * Decide a DM de um comentário. `jaEnviadas` traz os comentários e as pessoas
 * (por publicação) que já receberam: 1 DM por comentário e sem repetir para a
 * mesma pessoa na mesma publicação.
 */
export function decidirDm(c: Comentario, p: Pub, agora: string = REGUA.agora, jaEnviadas: Set<string> = new Set()): DecisaoDm {
  const kw = palavraChave(c.texto);
  if (!kw) return { tipo: "recusa", motivo: "sem palavra-chave" };
  if (c.dm_enviada || jaEnviadas.has(c.id) || jaEnviadas.has(`${p.id}:${c.instagram}`)) return { tipo: "recusa", motivo: "já recebeu DM" };
  if (p.tipo === "live") {
    if (p.encerrada_em && ms(agora) > ms(p.encerrada_em)) return { tipo: "recusa", motivo: "live encerrada" };
  } else if (ms(agora) - ms(c.em) > 7 * DIA) return { tipo: "recusa", motivo: "fora dos 7 dias" };
  const ref = refDoComentario(c, p, kw);
  const link = `${LINK_FORMULARIO}?ref=${ref}`;
  return { tipo: "dm", palavra: kw, ref, link, texto: TEXTO_DM[kw].replace("{link}", link) };
}

export type LinhaInstagram = {
  comentario: Comentario;
  publicacao: Pub;
  decisao: DecisaoDm;
  /** Lead da base com o mesmo @, quando já existe. */
  lead: Lead | null;
};
/** Todas as decisões, em ordem de chegada, sem repetir DM. */
export function processarComentarios(leads: Lead[], d: DadosInstagram = INSTAGRAM, agora: string = REGUA.agora): LinhaInstagram[] {
  const enviadas = new Set<string>();
  const porArroba = new Map(leads.filter((l) => l.instagram).map((l) => [l.instagram!.toLowerCase(), l]));
  return [...d.comentarios]
    .sort((a, b) => ms(a.em) - ms(b.em))
    .map((c) => {
      const p = d.publicacoes.find((x) => x.id === c.publicacao_id)!;
      const decisao = decidirDm(c, p, agora, enviadas);
      if (decisao.tipo === "dm") {
        enviadas.add(c.id);
        enviadas.add(`${p.id}:${c.instagram}`);
      }
      if (c.dm_enviada) enviadas.add(`${p.id}:${c.instagram}`);
      return { comentario: c, publicacao: p, decisao, lead: porArroba.get(c.instagram.toLowerCase()) || null };
    });
}

/** Quem preenche o formulário pelo link vira lead com a origem da publicação. */
export function leadDoFormulario(
  linha: LinhaInstagram,
  form: { nome: string; telefone: string; especialidade: string; cidade: string; sdr_id: string },
  agora: string = REGUA.agora,
): SeedLead {
  if (linha.decisao.tipo !== "dm") throw new Error("Só comentário que recebeu DM leva ao formulário.");
  const o = origemDoLead({ publicacao: { tipo: linha.publicacao.tipo, id: linha.publicacao.id, ad_id: linha.publicacao.ad_id }, ref: linha.decisao.ref });
  if (!o) throw new Error("Sem origem, o lead não salva.");
  const id = `IG-${linha.comentario.id}`;
  return {
    id,
    nome: form.nome,
    especialidade: form.especialidade,
    cidade: form.cidade,
    origem: o.origem,
    sub_origem: o.sub_origem,
    ref: linha.decisao.ref,
    palavra_chave: linha.decisao.palavra,
    instagram: linha.comentario.instagram,
    ...(linha.publicacao.ad_id ? { ad_id: linha.publicacao.ad_id } : {}),
    sdr_id: form.sdr_id,
    telefone: form.telefone,
    email: `${id.toLowerCase()}@example.invalid`,
    created_at: agora,
    funil: "principal",
    eventos: [
      {
        id: `${id}-E001`,
        lead_id: id,
        tipo: "entrada",
        em: agora,
        canal: "formulario",
        direcao: "interno",
        autor: { id: "sistema", nome: "Sistema", papel: "sistema" },
        texto: `Formulário preenchido pelo link da DM (${linha.decisao.palavra}). Origem: ${o.origem}.`,
        payload: { ref: linha.decisao.ref, comentario_id: linha.comentario.id },
      },
    ],
  };
}
