/** Contratos das ferramentas locais; a integração futura usa os mesmos DTOs. Autor: Pedro. */
import type { EstadoMemoriaOS } from "./memoria-tipos";
import type { Lead, Regua } from "../../modelo";
import type { Script } from "../scripts";
import type { Cadencia } from "../cadencias";
import type { CallAnalisada } from "../objecoes-calls";
import type { Abordagem } from "../social-seller";
export type UsuarioOS = { id: string; nome: string; papel: "sdr" | "gestor" };
export type Intencao = "funil" | "novos_sem_resposta" | "esperando_resposta" | "parados" | "sdr" | "origem" | "agenda" | "no_show" | "perdas" | "objecoes_calls" | "como_responder" | "quentes_insta" | "base_parada" | "pendencias" | "scripts" | "minha_fila" | "metas" | "followups" | "lead" | "horario" | "valores" | "link_formulario" | "ajuda" | "aprendizados"
  // Reunião de 13/11.
  | "trocas" | "plantao" | "horarios_livres" | "sinais" | "indicacoes" | "pedidos_indicacao" | "ligacoes" | "social_seller" | "provas" | "capacidade" | "incoerencias";
export type EntidadesOS = { sdr_id?: string; lead_id?: string; lead_ids?: string[]; periodo?: "hoje" | "semana" | "30dias"; origem?: string; etapa?: string; objecao_id?: number; especialidade?: string };
export type IntencaoCatalogo = { id: Intencao; titulo: string; quem: ("sdr"|"gestor")[]; exemplos: string[]; palavras: string[]; ferramenta: string; botao: string | null };
export type Entendimento = { intencao: Intencao | null; entidades: EntidadesOS; confianca: number; alternativas: Intencao[] };
export type ContextoOS = { leads: Lead[]; scripts: Script[]; cadencias: Cadencia[]; calls: CallAnalisada[]; regua: Regua; memoria?: EstadoMemoriaOS; abordagens?: Abordagem[] };
export type AcaoOS = { rotulo: string; destino?: "conversas"|"prospeccao"|"ligacoes"|"kanban"|"social"|"scripts"|"painel"|"aprendizados"; lead_id?: string; aba?: "biblioteca"|"objecoes"|"playbook"|"provas"; ancora?: string; pergunta?: string };
export type ItemOS = { nome: string; detalhe: string; lead_id?: string };
/** Nenhum Lead completo atravessa a fronteira da resposta. */
export type ResultadoOS = { status: "respondida"|"lacuna"|"esclarecer"|"restrita"; resumo: string; itens: ItemOS[]; total?: number; regra: string; filtro: string; periodo: string; acoes: AcaoOS[]; perguntas: string[]; ferramenta: string | null; intencao: Intencao | null };
export type RespostaOS = ResultadoOS & { mais: number; fonte: string; dica?: string };
/** Histórico visual efêmero da sessão. Separado da memória analítica, que não guarda respostas. */
export type TrocaOS = { id: string; usuario_id: string; pergunta: string; resposta: RespostaOS; ajudou: "sim" | "nao" | null };
