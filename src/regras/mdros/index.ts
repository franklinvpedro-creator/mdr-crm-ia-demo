import { entender } from "./entender";
import { executarFerramenta } from "./ferramentas";
import { dicasParaUsuario, respostaPadraoPara, temaDaPergunta } from "./aprendizado";
import { mascarar } from "./privacidade";
import { redigir } from "./redigir";
import type { ContextoOS, UsuarioOS } from "./tipos";
export * from "./tipos";
export { entender, executarFerramenta, redigir };
/** Reavalia o estado recebido a cada pergunta; não há cache de números. */
export function responder(pergunta:string, quem:UsuarioOS, contexto:ContextoOS) {
  const entendimento=entender(pergunta,quem,contexto.leads);
  const resposta=redigir(executarFerramenta(entendimento,quem,contexto),contexto.regua.agora);
  if (contexto.memoria && resposta.status !== "restrita") {
    const padrao=respostaPadraoPara(contexto.memoria,pergunta,entendimento,quem);
    if (padrao && resposta.status === "lacuna") {
      const dia=new Date(padrao.em).toLocaleDateString("pt-BR",{timeZone:"America/Fortaleza",day:"2-digit",month:"2-digit"});
      resposta.status="respondida";
      resposta.resumo=`Resposta do gestor, ${dia}.\n${mascarar(padrao.texto)}`;
      resposta.ferramenta="respostaPadraoPara";
      resposta.regra="Resposta padrão escrita e aprovada pelo gestor para este tema";
    }
    const tema=temaDaPergunta(pergunta,entendimento);
    const dica=dicasParaUsuario(contexto.memoria,quem).find(d=>d.tema===tema);
    if (dica && !padrao) resposta.dica=mascarar(dica.texto);
  }
  return {entendimento,resposta};
}
