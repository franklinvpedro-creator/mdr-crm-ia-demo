/** Memória analítica: somente perguntas mascaradas e decisões; nunca respostas com dados de leads. Autor: Pedro. */
import type { AcaoOS, Intencao } from "./tipos";
import type { Script } from "../scripts";
export type RegistroPerguntaOS = {
 id:string; em:string; usuario_id:string; papel:"sdr"|"gestor"; texto:string;
 intencao:Intencao|null;
 entidades:{sdr_id?:string;lead_id?:string;lead_ids?:string[];periodo?:string;origem_id?:string;etapa_id?:string;objecao_id?:number};
 respondida:boolean; ferramenta:string|null; ajudou:"sim"|"nao"|null;
};
export type TipoEstrategiaOS="treino"|"atalho"|"script_novo"|"melhoria_crm"|"resposta_padrao"|"coaching"|"revisar_resposta";
export type EstrategiaOS={
 id:string; tema:string; tipo:TipoEstrategiaOS; titulo:string; evidencia:string;
 muda:string; onde:string; metrica:string; revisao_em:string; dica:string;
 privado:boolean; usuario_id?:string; acao?:AcaoOS; script?:Partial<Script>;
};
export type DecisaoEstrategiaOS={estrategia:EstrategiaOS;status:"aprovada"|"descartada";em:string;resposta?:string;motivo?:string};
export type EstadoMemoriaOS={historico:RegistroPerguntaOS[];decisoes:DecisaoEstrategiaOS[]};
export type TemaOS={tema:string;titulo:string;total:number;porUsuario:{id:string;nome:string;total:number}[];ajudouPct:number|null;semResposta:number;naoAjudou:number;exemplo:string};
export type AprendizadosOS={maisPerguntado:TemaOS[];semResposta:TemaOS[];sugeridas:EstrategiaOS[];aprovadas:DecisaoEstrategiaOS[];descartadas:DecisaoEstrategiaOS[]};
export type DicaOS={id:string;tema:string;texto:string;em:string};
export type ConfigMemoriaOS={janelaDias:number;minimoRepeticoes:number;minimoNaoAjudou:number;revisarEmDias:number};
