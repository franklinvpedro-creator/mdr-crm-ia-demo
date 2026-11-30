export type Etapa =
  | "novo"
  | "contatado"
  | "respondido"
  | "qualificacao"
  | "agendado"
  | "call_feita"
  | "vendido"
  | "no-show"
  | "perdido"
  | "desqualificado"
  | "agora_nao"
  | "banco"
  | "nao_contatar";
export type Autor = {
  id: string;
  nome: string;
  papel: "sdr" | "gestor" | "closer" | "sistema" | "lead";
};
export type FatoBant = {
  status: "colhido" | "parcial" | "nao_colhido";
  resumo: string;
  validado_na_conversa: boolean;
  trecho: string;
};
export type Fatos = {
  bant: Record<"orcamento" | "decisor" | "necessidade" | "prazo", FatoBant>;
  decisores: {
    papel: string;
    vai_estar_na_call: "sim" | "nao" | "nao_colhido";
    trecho: string;
  }[];
  dor: { texto: string; trecho: string };
  desejo: { texto: string; trecho: string };
  objecoes: { tipo: string; texto: string; tratada: boolean; trecho: string }[];
  especialidade: string;
  cidade: string;
  quem_indicou: { nome: string; trecho: string };
  proximo_passo: { acao: string; data: string; trecho: string };
};
export type Sugestao = {
  etapa: Etapa | "";
  motivo: string;
  confianca: number;
  motivo_perda: string | null;
  data_retorno: string | null;
  trecho: string;
};
export type Qualidade = {
  item: string;
  resultado: "fez" | "parcial" | "nao_fez" | "nao_se_aplica";
  observacao: string;
  trecho: string;
};
export type Analise = {
  lead_id: string;
  analisado_em: string;
  fatos: Fatos;
  sugestao: Sugestao;
  qualidade: Qualidade[];
};
export type Formulario = {
  nome: string;
  whatsapp: string;
  email: string;
  medico: boolean;
  tem_especialidade: string;
  especialidade: string;
  semana: string;
  faturamento: string;
  prazo: string;
  /** O que o lead quer mudar, em texto livre (formulário novo). */
  desejo?: string;
  /** Principal dificuldade, em texto livre (reunião de 13/11). */
  dificuldade?: string;
  /** Situação de atendimento: consultorio_proprio, clinica_terceiros, plantao ou misto (reunião de 13/11). */
  atendimento?: string;
};
export type TipoEvento =
  | "entrada"
  | "mensagem"
  | "audio"
  | "ligacao"
  | "resumo_ligacao"
  | "bant"
  | "analise"
  | "aceitar_sugestao"
  | "rejeitar_sugestao"
  | "mover_sdr"
  | "agenda"
  | "marcar_call"
  | "pagamento"
  | "cadencia"
  | "opt_out"
  | "edicao_sdr"
  | "requalificacao"
  | "troca_sdr"
  | "plantao"
  | "sinal"
  | "indicacao";
export type Evento = {
  id: string;
  lead_id: string;
  tipo: TipoEvento;
  em: string;
  canal: "whatsapp" | "formulario" | "agenda" | "pagamento" | "sistema";
  direcao: "entrada" | "saida" | "interno";
  autor: Autor;
  texto: string;
  duracao?: number;
  atendida?: boolean;
  transcricao_duvidosa?: boolean;
  payload?: Record<string, any>;
  legenda?: string;
};
export type Movimento = {
  id: string;
  de: Etapa | null;
  para: Etapa;
  em: string;
  quem: string;
  ator: "sistema" | "ia_aceita" | "sdr";
  motivo: string;
  evento_id: string;
};
export type Call = {
  id: string;
  inicio: string;
  criada_em: string;
  status: "agendada" | "realizada" | "no_show" | "reagendada" | "cancelada";
  closer: string;
  decisor_confirmado: boolean;
  /** Resposta da agenda sobre quem decide: confirmado, sozinho ou pendente (reunião de 13/11). */
  decisor?: "confirmado" | "sozinho" | "pendente";
  call_pai?: string;
  marcada_em?: string;
};
export type SeedLead = {
  id: string;
  nome: string;
  especialidade: string;
  cidade: string;
  origem: string;
  sdr_id: string;
  telefone: string;
  email: string;
  created_at: string;
  funil: "principal" | "reativacao";
  cenario?: number;
  cenario_titulo?: string;
  /** Lista importada na Prospecção, quando o lead veio de uma. */
  lista?: string;
  /** Detalhe da origem: post, anúncio, código, origem antiga. */
  sub_origem?: string;
  /** Origem antiga que não bateu com a lista fechada. */
  origem_revisar?: boolean;
  utm?: { source?: string; medium?: string; campaign?: string; content?: string };
  /** Anúncio do Meta que gerou a conversa (referral do Direct). */
  ad_id?: string;
  /** Código do link ig.me ou do formulário (ref=bio, ref=emb_ana). */
  ref?: string;
  palavra_chave?: string;
  /** @ do Instagram, sem o @. */
  instagram?: string;
  /** Aceitou receber mensagem ativa no WhatsApp. */
  opt_in?: boolean;
  /** Lead (cliente) que indicou este, quando a SDR pediu a indicação (reunião de 13/11). */
  indicado_por?: string;
  eventos: Evento[];
};
export type Lead = Omit<SeedLead, "eventos"> & {
  etapa: Etapa;
  etapa_desde: string;
  ultimo_contato: string | null;
  primeiro_contato: string | null;
  primeira_resposta: string | null;
  eventos: Evento[];
  historico: Movimento[];
  calls: Call[];
  formulario: Formulario | null;
  bant_fora: boolean;
  requalificado: boolean;
  nao_contatar: boolean;
  analise: Analise | null;
  sugestao: (Sugestao & { em: string }) | null;
  revisao: (Sugestao & { em: string }) | null;
  edicoes: Record<string, { valor: any; em: string; autor: string }>;
  motivo_perda: string | null;
  data_retorno: string | null;
  recebido: number;
  /** tipo: sinal, restante (fecha a venda) ou venda integral. Sem tipo: base antiga (ver regras/sinal.ts). */
  pagamentos: { id: string; call_id: string; valor: number; em: string; tipo?: "sinal" | "restante" | "venda" }[];
};
export type Regua = {
  agora: string;
  confiancaMinima: number;
  inatividadeIaHoras: number;
  corteHora: number;
  /** Dias da semana com call: 0 domingo a 6 sábado. */
  diasDeCall: number[];
  paradoHoras: number;
  cadencia: number[];
  qualificacao: { aDefinir: boolean; faixaMinima: number; prazos: string[] };
  limiares: Record<
    string,
    { verde: number; amarelo: number; sentido: "maior" | "menor" }
  >;
  /** Sem sugestão de envio entre `inicio` e `fim` (horas) e, se marcado, no domingo. */
  janelaSilencio?: { inicio: number; fim: number; domingo: boolean };
  /** Metas do dia por SDR, sem ranking. */
  metasDia?: { primeiros_contatos: number; followups: number; inicioExpediente: number; fimExpediente: number };
  /** Reunião de 13/11: filtro "7 dias sem chamar" (dias sem contato da SDR). */
  semContatoDias?: number;
  /** Reunião de 13/11: troca de SDR por 8 follow-ups sem resposta ou 7 dias sem chamar. */
  troca?: { followupsSemResposta: number; diasSemContato: number; /** A partir de quando a troca é automática; antes disso vira acúmulo para o gestor. */ vigencia?: string };
  /** Horário comercial das SDRs (horas locais e dias da semana, 0 = domingo). */
  expediente?: { inicio: number; fim: number; dias: number[] };
  /** Plantão fora do horário: assumir em `assumirMin` e chamar em `contatoMin`. */
  foraDoHorario?: { assumirMin: number; contatoMin: number; sabado: boolean };
  /** Leads ativos que cada SDR aguenta (padrão e exceções por id). */
  capacidade?: { padrao: number } & Record<string, number>;
};
