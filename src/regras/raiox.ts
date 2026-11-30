/**
 * Raio-X automático do perfil: diagnóstico por regra a partir de dados do
 * perfil (seguidores, posts por semana, temas, bio, link e destaques), em
 * linguagem de coaching (pontos fortes e oportunidades), sem nota e sem
 * promessa, com CTA para o formulário. Funções puras.
 * Autor: Pedro.
 */
import { LINK_FORMULARIO } from "./instagram";
import dados from "../dados/raiox.json";

export type PerfilIg = {
  instagram: string;
  nome: string;
  especialidade: string;
  cidade: string;
  seguidores: number;
  posts_semana: number;
  temas: string[];
  bio: string;
  link_na_bio: boolean;
  destaques: number;
};
export const PERFIS_RAIOX = dados as PerfilIg[];
export type ItemRaioX = { tema: string; texto: string };
export type RaioX = { perfil: PerfilIg; fortes: ItemRaioX[]; oportunidades: ItemRaioX[]; cta: { texto: string; link: string } };

const norm = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
const RE_PERTO = /(rotina|bastidor|duvida|paciente|dia a dia|consultorio|historia|caso)/;
const RE_SENSIVEL = /(antes e depois|antes-e-depois)/;

export function diagnosticar(p: PerfilIg): RaioX {
  const fortes: ItemRaioX[] = [],
    op: ItemRaioX[] = [];
  const bio = norm(p.bio);
  if (p.posts_semana >= 3) fortes.push({ tema: "Constância", texto: `${p.posts_semana} posts por semana: quem chega encontra conteúdo novo.` });
  else
    op.push({
      tema: "Constância",
      texto: `${p.posts_semana < 1 ? "Menos de um post" : `${p.posts_semana} post`} por semana. Um calendário simples, com 2 a 3 posts, mantém o perfil vivo.`,
    });
  const temEspecialidade = bio.includes(norm(p.especialidade).split(" ")[0].slice(0, 6));
  const temCidade = bio.includes(norm(p.cidade));
  if (temEspecialidade && temCidade) fortes.push({ tema: "Bio", texto: "A bio diz o que você faz e onde atende." });
  else
    op.push({
      tema: "Bio",
      texto: `A bio ainda não diz ${[!temEspecialidade && "a especialidade", !temCidade && "a cidade"].filter(Boolean).join(" nem ")}. Quem chega precisa saber em 3 segundos.`,
    });
  if (p.link_na_bio) fortes.push({ tema: "Link", texto: "Tem link na bio para o paciente agendar." });
  else op.push({ tema: "Link", texto: "Sem link na bio: o paciente interessado não tem caminho para agendar." });
  const perto = p.temas.filter((t) => RE_PERTO.test(norm(t)));
  if (perto.length) fortes.push({ tema: "Conteúdo", texto: `Temas que aproximam o paciente: ${perto.join(", ")}.` });
  else op.push({ tema: "Conteúdo", texto: "Os temas falam mais para colegas do que para pacientes. Rotina, dúvidas comuns e bastidores aproximam." });
  if (p.temas.some((t) => RE_SENSIVEL.test(norm(t))))
    op.push({ tema: "Cuidado", texto: "Antes e depois tem regra própria na publicidade médica. Vale revisar com as normas do CFM." });
  if (p.destaques >= 3) fortes.push({ tema: "Destaques", texto: `${p.destaques} destaques organizam quem você é e como atende.` });
  else op.push({ tema: "Destaques", texto: "Poucos destaques. Três já ajudam: quem sou, como atendo, dúvidas." });
  // Sem elogio inventado: escolhe uma evidência disponível, antes de sugerir melhorias.
  if (!fortes.length) {
    const tema = p.temas.find((t) => t.trim() && !RE_SENSIVEL.test(norm(t)));
    if (p.seguidores > 0) fortes.push({ tema: "Público", texto: `${p.seguidores.toLocaleString("pt-BR")} pessoas já acompanham seu perfil.` });
    else if (tema) fortes.push({ tema: "Conteúdo", texto: `Você já fala de ${tema}.` });
    else if (p.bio.trim()) fortes.push({ tema: "Bio", texto: `Sua bio já tem uma apresentação: “${p.bio.trim()}”.` });
    else fortes.push({ tema: "Ponto de partida", texto: "Seu perfil está cadastrado para análise." });
  }
  return {
    perfil: p,
    fortes,
    oportunidades: op,
    cta: {
      texto: `${p.nome.replace(/^Dra?\.\s*/, "")}, quer conversar sobre o que fazer primeiro no seu perfil? Preencha o formulário e a gente te chama.`,
      link: `${LINK_FORMULARIO}?ref=raiox`,
    },
  };
}
