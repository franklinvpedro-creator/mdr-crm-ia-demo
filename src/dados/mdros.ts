/** Histórico fictício reclassificado ao carregar. Nenhuma resposta é persistida aqui. Autor: Pedro. */
import historico from "./mdros-historico.json";
import scripts from "./scripts.json";
import { criarBase } from "./index";
import { callsIniciais } from "./calls";
import { EQUIPE, REGUA } from "../config";
import { cadenciasIniciais } from "../regras/cadencias";
import type { Script } from "../regras/scripts";
import { entender } from "../regras/mdros/entender";
import { executarFerramenta } from "../regras/mdros/ferramentas";
import { criarRegistro } from "../regras/mdros/aprendizado";
import type { ContextoOS, UsuarioOS } from "../regras/mdros/tipos";
import type { EstadoMemoriaOS } from "../regras/mdros/memoria-tipos";
export function memoriaInicial(ctx:ContextoOS={leads:criarBase(),scripts:scripts as Script[],cadencias:cadenciasIniciais(),calls:callsIniciais(),regua:REGUA}):EstadoMemoriaOS {
 return {historico:historico.map(h=>{
  const quem=EQUIPE.find(p=>p.id===h.usuario_id)! as UsuarioOS;
  const e=entender(h.texto,quem,ctx.leads);
  const r=executarFerramenta(e,quem,ctx);
  return criarRegistro(h.id,h.texto,quem,h.em,e,r,h.ajudou as "sim"|"nao"|null);
 }),decisoes:[]};
}
