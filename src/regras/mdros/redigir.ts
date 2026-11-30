import type { ResultadoOS, RespostaOS } from "./tipos";
import { mascarar } from "./privacidade";
/** Redação determinística: não produz números, apenas apresenta o resultado da ferramenta. */
export function redigir(resultado: ResultadoOS, agora: string): RespostaOS {
  const dia = new Date(agora).toLocaleDateString("pt-BR", {timeZone:"America/Fortaleza", day:"2-digit",month:"2-digit"});
  const hora = new Date(agora).toLocaleTimeString("pt-BR", {timeZone:"America/Fortaleza",hour:"2-digit",minute:"2-digit"});
  return {...resultado, resumo:mascarar(resultado.resumo),
    itens:resultado.itens.slice(0,5).map(i=>({...i,nome:mascarar(i.nome),detalhe:mascarar(i.detalhe)})),
    mais:Math.max(0,resultado.itens.length-5), acoes:resultado.acoes.slice(0,2).map(a=>({...a,rotulo:mascarar(a.rotulo),...(a.pergunta?{pergunta:mascarar(a.pergunta)}:{})})),
    regra:mascarar(resultado.regra),filtro:mascarar(resultado.filtro),periodo:mascarar(resultado.periodo),perguntas:resultado.perguntas.map(mascarar),
    fonte:`Dados do CRM em ${dia}, ${hora} (relógio da demonstração).`};
}
