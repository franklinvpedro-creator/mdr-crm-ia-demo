import dados from "./dados/regua.json";
import type { Etapa, Regua } from "./modelo";
export const REGUA = dados as Regua;
export const ETAPAS: { id: Etapa; nome: string; equivalencia?: string }[] = [
  { id: "novo", nome: "Novo" },
  { id: "contatado", nome: "Contatado" },
  { id: "respondido", nome: "Respondido", equivalencia: "Respondeu" },
  { id: "qualificacao", nome: "Qualificação", equivalencia: "Qualificado" },
  { id: "agendado", nome: "Agendado", equivalencia: "Call marcada" },
  { id: "call_feita", nome: "Call feita" },
  { id: "vendido", nome: "Vendido", equivalencia: "Venda" },
];
export const SAIDAS: { id: Etapa; nome: string }[] = [
  { id: "no-show", nome: "No-show" },
  { id: "perdido", nome: "Perdido" },
  { id: "desqualificado", nome: "Desqualificado" },
  { id: "agora_nao", nome: "Agora não" },
  { id: "banco", nome: "Banco" },
  { id: "nao_contatar", nome: "Não contatar" },
];
export const nomeEtapa = (id: string) =>
  [...ETAPAS, ...SAIDAS].find((e) => e.id === id)?.nome || id;
export const ORIGENS = [
  "Instagram orgânico",
  "Tráfego",
  "Indicação",
  "MDR Talk",
  "E-mail",
  "WhatsApp",
  "Embaixador",
  "Evento",
  "Mesa",
  "Lead Perdido",
  "Revisar origem",
];
export const MOTIVOS = [
  "preço",
  "não é o momento",
  "cônjuge ou sócio",
  "tempo",
  "já tentou agência",
  "não confia",
  "sumiu",
  "outro",
];
export const FAIXAS = [
  "Até 20 mil",
  "De 20 a 50 mil",
  "De 50 a 100 mil",
  "Mais de 100 mil",
];
export const EQUIPE = [
  { id: "sdr-1", nome: "Lia Venturi", iniciais: "LV", papel: "sdr" as const },
  { id: "sdr-2", nome: "Nina Valença", iniciais: "NV", papel: "sdr" as const },
  {
    id: "gestor-1",
    nome: "Caio Alvor",
    iniciais: "CA",
    papel: "gestor" as const,
  },
];
export const QUALIDADE: Record<string, string> = {
  velocidade: "Velocidade",
  abertura: "Dor e desejo na abertura",
  bant_validado: "BANT validado",
  requalificacao: "Requalificação",
  decisores_na_call: "Decisores na call",
  informacao_correta: "Informação correta",
  follow_up: "Follow-up",
  proximo_passo: "Próximo passo",
  objecao: "Acolhimento da objeção",
  indicacao: "Indicação",
  respeito_ao_pare: "Respeito ao pare",
};
export const RESULTADOS = {
  fez: "Fez",
  parcial: "Parcial",
  nao_fez: "Não fez",
  nao_se_aplica: "Não se aplica",
};
