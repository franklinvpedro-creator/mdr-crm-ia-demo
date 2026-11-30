/**
 * Scripts das SDRs: modelo, variáveis, validação, importação, aprovação,
 * versões, cobertura e uso. Funções puras, sem rede.
 * Autor: Pedro.
 */
import type { Etapa, Lead } from "../modelo";
import { EQUIPE, REGUA, nomeEtapa } from "../config";
import { fatosEfetivos, ms } from "./motor";

export type Categoria =
  | "abertura"
  | "follow_up"
  | "qualificacao"
  | "decisor"
  | "objecao"
  | "confirmacao"
  | "no_show"
  | "reengajamento"
  | "pos_call"
  | "indicacao"
  | "nutricao";
export type Canal = "mensagem" | "audio" | "ligacao";
export type StatusScript = "rascunho" | "em_validacao" | "aprovado" | "arquivado";
export type Versao = {
  versao: number;
  corpo: string;
  em: string;
  autor: string;
  comentario?: string;
};
export type Comentario = { versao: number; autor: string; texto: string; em: string };
export type Script = {
  id: string;
  titulo: string;
  categoria: Categoria;
  canal: Canal;
  /** Etapas do funil onde o script serve. */
  etapas: Etapa[];
  /** Tipo da objeção, quando categoria = objecao. */
  objecao?: string;
  /** Texto com {{variaveis}}. É a versão em uso. */
  corpo: string;
  versao: number;
  status: StatusScript;
  autor: string;
  aprovado_por?: string;
  aprovado_em?: string;
  historico: Versao[];
  tags: string[];
  /**
   * Nova versão de um script aprovado, ainda em validação. A versão em `corpo`
   * continua em uso até esta ser aprovada.
   */
  proposta?: Versao & { status: "rascunho" | "em_validacao" };
  comentarios?: Comentario[];
  /** Momento da cadência em que o script serve (ex.: 3 para D3). */
  dia?: number;
  /** Variante A, B ou C do mesmo passo (reunião de 13/11): as aprovadas se revezam por lead. */
  variante?: Variante;
};
export type Variante = "A" | "B" | "C";
export const VARIANTES: Variante[] = ["A", "B", "C"];

export const CATEGORIAS: { id: Categoria; nome: string }[] = [
  { id: "abertura", nome: "Abertura" },
  { id: "follow_up", nome: "Follow-up" },
  { id: "qualificacao", nome: "Qualificação" },
  { id: "decisor", nome: "Decisor" },
  { id: "objecao", nome: "Objeção" },
  { id: "confirmacao", nome: "Confirmação" },
  { id: "no_show", nome: "No-show" },
  { id: "reengajamento", nome: "Reengajamento" },
  { id: "pos_call", nome: "Pós-call" },
  { id: "indicacao", nome: "Indicação" },
  { id: "nutricao", nome: "Nutrição até a call" },
];
export const nomeCategoria = (c: string) => CATEGORIAS.find((x) => x.id === c)?.nome || c;
export const CANAIS: { id: Canal; nome: string }[] = [
  { id: "mensagem", nome: "Mensagem" },
  { id: "audio", nome: "Áudio" },
  { id: "ligacao", nome: "Ligação" },
];
export const nomeCanal = (c: string) => CANAIS.find((x) => x.id === c)?.nome || c;
export const STATUS: { id: StatusScript; nome: string }[] = [
  { id: "rascunho", nome: "Rascunho" },
  { id: "em_validacao", nome: "Em validação" },
  { id: "aprovado", nome: "Aprovado" },
  { id: "arquivado", nome: "Arquivado" },
];
export const nomeStatus = (s: string) => STATUS.find((x) => x.id === s)?.nome || s;
export const OBJECOES = [
  "tempo",
  "cidade pequena",
  "já tentou agência",
  "vergonha",
  "especialidade",
  "preço",
  "cônjuge ou sócio",
  "vou pensar",
];

/* ---------- Variáveis ---------- */
export const VARIAVEIS: { id: string; nome: string; exemplo: string }[] = [
  { id: "nome", nome: "Primeiro nome do lead", exemplo: "Amélia" },
  { id: "meu_nome", nome: "Primeiro nome da SDR", exemplo: "Nina" },
  { id: "especialidade", nome: "Especialidade", exemplo: "dermatologia" },
  { id: "cidade", nome: "Cidade", exemplo: "Aurora das Palmeiras" },
  { id: "dor", nome: "Dor colhida na conversa", exemplo: "plantão demais" },
  { id: "desejo", nome: "Desejo colhido na conversa", exemplo: "agenda previsível" },
  { id: "decisor", nome: "Quem decide junto", exemplo: "sua esposa" },
  { id: "dia_call", nome: "Dia da call", exemplo: "quinta" },
  { id: "hora_call", nome: "Hora da call", exemplo: "15h" },
  { id: "link_bant", nome: "Link do formulário BANT", exemplo: "[link do formulário]" },
  { id: "quem_indicou", nome: "Quem indicou o lead", exemplo: "Dra. Clara" },
];
const IDS_VARIAVEIS = new Set(VARIAVEIS.map((v) => v.id));
const RE_VAR = /\{\{\s*([^{}]+?)\s*\}\}/g;
/** Variáveis citadas no corpo, na ordem, sem repetir. */
export function variaveisDoCorpo(corpo: string): string[] {
  const out: string[] = [];
  for (const m of corpo.matchAll(RE_VAR)) if (!out.includes(m[1])) out.push(m[1]);
  return out;
}
export const variavelConhecida = (v: string) => IDS_VARIAVEIS.has(v);

/** Partes do texto para destacar variáveis na interface. */
export function partes(corpo: string): { texto: string; variavel?: string }[] {
  const out: { texto: string; variavel?: string }[] = [];
  let i = 0;
  for (const m of corpo.matchAll(RE_VAR)) {
    if (m.index! > i) out.push({ texto: corpo.slice(i, m.index) });
    out.push({ texto: m[0], variavel: m[1] });
    i = m.index! + m[0].length;
  }
  if (i < corpo.length) out.push({ texto: corpo.slice(i) });
  return out;
}

/* ---------- Preenchimento com o lead ---------- */
const FUSO = "America/Fortaleza";
const PAPEL_SEU: Record<string, string> = {
  conjuge: "seu cônjuge",
  esposa: "sua esposa",
  marido: "seu marido",
  socio: "seu sócio",
  socia: "sua sócia",
  pai: "seu pai",
  mae: "sua mãe",
};
/** Valores das variáveis para um lead. Vazio quando a ficha ainda não tem o dado. */
export function contextoDoLead(l: Lead, agora: string = REGUA.agora): Record<string, string> {
  const f = fatosEfetivos(l);
  const sdr = EQUIPE.find((s) => s.id === l.sdr_id);
  const call = l.calls
    .filter((c) => c.status === "agendada" && ms(c.inicio) > ms(agora))
    .sort((a, b) => ms(a.inicio) - ms(b.inicio))[0];
  const decisores = (f?.decisores || [])
    .map((d) => d.papel.toLowerCase())
    .filter((p) => !/^(o pr[oó]prio|pr[oó]prio|lead|sozinh)/i.test(p));
  const decisor =
    decisores.includes("pai") && decisores.includes("mae")
      ? "seus pais"
      : decisores[0]
        ? PAPEL_SEU[decisores[0]] || decisores[0]
        : "";
  const dia = call
    ? new Date(call.inicio)
        .toLocaleString("pt-BR", { timeZone: FUSO, weekday: "long" })
        .replace("-feira", "")
    : "";
  const hora = call
    ? new Date(call.inicio)
        .toLocaleString("pt-BR", { timeZone: FUSO, hour: "2-digit", minute: "2-digit" })
        .replace(":00", "h")
    : "";
  return {
    nome: l.nome.split(" ")[0],
    meu_nome: sdr?.nome.split(" ")[0] || "",
    especialidade: (f?.especialidade || l.especialidade || "").toLowerCase(),
    cidade: f?.cidade || l.cidade || "",
    dor: f?.dor.texto || "",
    desejo: f?.desejo.texto || "",
    decisor,
    dia_call: dia,
    hora_call: hora,
    link_bant: "[link do formulário]",
    quem_indicou: f?.quem_indicou.nome || "",
  };
}
/**
 * Troca as variáveis pelos dados do lead. As que não têm dado continuam
 * escritas como {{variavel}} e aparecem em `faltando`.
 */
export function preencher(corpo: string, ctx: Record<string, string>) {
  const faltando: string[] = [];
  const texto = corpo.replace(RE_VAR, (todo, v: string) => {
    const valor = ctx[v];
    if (valor) return valor;
    if (!faltando.includes(v)) faltando.push(v);
    return `{{${v}}}`;
  });
  return { texto, faltando };
}
/** Variáveis ainda não preenchidas num texto que a SDR vai registrar. */
export const pendentesNoTexto = (t: string) => variaveisDoCorpo(t);

/* ---------- Validação ---------- */
export type Achado = { regra: string; rotulo: string; trecho: string; dica?: string };
export type Validacao = { bloqueios: Achado[]; oportunidades: Achado[]; fortes: Achado[] };

const RE_PROMESSA =
  /\b(garant\w*|resultado\s+(certo|garantido)|vai\s+(faturar|ganhar|lucrar|dobrar|triplicar)|(dobrar|triplicar)\s+(o\s+|seu\s+|sua\s+)?(faturamento|renda|ganhos?)|renda\s+(extra|garantida|de\s+R\$)|faturar\s+(R\$\s?)?\d|faturamento\s+de\s+(R\$\s?)?\d|ganhar\s+(R\$\s?)?\d|R\$\s?\d[\d.,]*\s*(mil\s*)?(por|\/|ao)\s*m[eê]s|\d+\s*mil\s*(por|\/|ao)\s*m[eê]s|em\s+\d+\s+(dias|semanas|meses)\s+(voc[eê]\s+)?(vai|já|terá|estará)|lucr\w+|enriquec\w*|100%\s+(de\s+)?(resultado|garantido|certo)|sucesso\s+garantido|retorno\s+(certo|garantido))/i;
const RE_URGENCIA =
  /(últimas?\s+vagas?|só\s+(hoje|até\s+hoje)|apenas\s+hoje|vagas?\s+limitadas?|restam\s+\d+|não\s+perca|últim[ao]\s+(chance|oportunidade)|agora\s+ou\s+nunca|acaba\s+(hoje|amanhã|já)|encerra\s+(hoje|amanhã|à\s+meia-noite)|promoção\s+(relâmpago|termina|acaba)|corre\s+(que|antes)|antes\s+que\s+acabe|oferta\s+(exclusiva\s+)?por\s+tempo\s+limitado)/i;
const RE_TELEFONE = /(\+?55[\s-]?)?\(?\b\d{2}\)?[\s-]?9\d{4}[\s-]?\d{4}\b/;
const RE_EMAIL = /[\w.+-]+@[\w-]+\.[\w.]+/;
const RE_CPF = /\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/;
const RE_PRECO =
  /(R\$\s?\d|\d[\d.,]*\s*(reais|mil\s+reais)|parcel(as|ado)\s+de\s+\d|\d+\s*x\s+de\s+\d|custa\s+\d|o\s+(preço|valor)\s+é\s+\d|investimento\s+de\s+(R\$\s?)?\d)/i;
const RE_PERGUNTA_ABERTA =
  /(^|[\s,.!:;“"(])(o\s+que|como|qual|quais|por\s+que|quando|onde|quem|quanto|em\s+que|de\s+que)\b[^?]*\?/i;
const RE_DOR_DESEJO =
  /(pesa|rotina|trava|incomoda|cansa|desafio|dificuldade|mudar|mudança|quer|gostaria|deseja|busca|sonh|objetivo|plant(ão|ões)|agenda|consultório|momento|\{\{dor\}\}|\{\{desejo\}\})/i;
const RE_ENTREGAVEIS =
  /(m[oó]dulos?|aulas?|encontros?\s+(semanais|mensais|ao\s+vivo)|b[oô]nus|entreg[aá]veis|plataforma|grupo\s+vip|mentorias?\s+em\s+grupo|\d+\s+sess(ão|ões)|acesso\s+vital[ií]cio|certificado)/i;
const RE_DECISOR =
  /(\{\{decisor\}\}|quem\s+(decide|mais\s+decide|participa)|decide\s+junto|decidir\s+junto|com\s+voc[eê]s\s+dois|c[oô]njuge|s[oó]ci[oa]|esposa|marido)/i;
const RE_AGENDAMENTO = /(\{\{dia_call\}\}|\{\{hora_call\}\}|agendar|marcar\s+(a\s+|uma\s+)?call|deixar\s+a\s+call|remarcar)/i;
const RE_VALOR =
  /(caso|ideia|material|exemplo|separei|pensei|conte[uú]do|dica|forma\s+de|vi\s+que|aprendi|mapa|passo|pergunta)/i;
const RE_SAIDA_RESPEITOSA =
  /(sem\s+problema|tudo\s+bem\s+se|vou\s+encerrar|encerrar\s+(esta|essa|por)|fico\s+por\s+aqui|não\s+vou\s+mais|porta\s+(fica\s+)?aberta|quando\s+fizer\s+sentido|se\s+fizer\s+sentido|respeito\s+seu\s+tempo|pode\s+me\s+chamar)/i;
const RE_EMOJI = /\p{Extended_Pictographic}/gu;
const SIGLAS = new Set(["MDR", "BANT", "CRM", "WHATSAPP", "CFM", "MFC", "SDR", "PDF"]);
const DIAS =
  /\b(amanhã|hoje|segunda|terça|quarta|quinta|sexta|sábado)(-feira)?\b[^.?!]*\b\d{1,2}(h|:\d{2})/i;

const trechoDe = (t: string, m: RegExpMatchArray | null, folga = 18) => {
  if (!m || m.index === undefined) return "";
  const a = Math.max(0, m.index - folga),
    b = Math.min(t.length, m.index + m[0].length + folga);
  return `${a > 0 ? "…" : ""}${t.slice(a, b).trim()}${b < t.length ? "…" : ""}`;
};
const primeiraFrase = (t: string) => t.split(/(?<=[?!.])\s+|\n/)[0] || t;
/** O roteiro de ligação é uma lista de tópicos, não uma mensagem. */
const ehMensagem = (s: Pick<Script, "canal">) => s.canal !== "ligacao";

/** Promessa de renda ou de resultado e urgência falsa, com o trecho e uma alternativa. */
export function avisoLinguagem(texto: string): Achado[] {
  const out: Achado[] = [];
  const p = texto.match(RE_PROMESSA);
  if (p)
    out.push({
      regra: "promessa",
      rotulo: "Promessa de renda, faturamento ou resultado",
      trecho: trechoDe(texto, p),
      dica: "Pergunte o que a pessoa quer construir. Ex.: “O que mudaria na sua rotina se a agenda particular andasse?”",
    });
  const u = texto.match(RE_URGENCIA);
  if (u)
    out.push({
      regra: "urgencia",
      rotulo: "Urgência falsa",
      trecho: trechoDe(texto, u),
      dica: "Use o tempo da pessoa. Ex.: “Quando faria sentido conversarmos com calma?”",
    });
  return out;
}

export function validar(s: Pick<Script, "corpo" | "categoria" | "canal" | "titulo" | "tags"> & { dia?: number }): Validacao {
  const t = s.corpo || "";
  const bloqueios: Achado[] = [],
    oportunidades: Achado[] = [],
    fortes: Achado[] = [];
  if (!t.trim()) {
    bloqueios.push({ regra: "vazio", rotulo: "Corpo vazio", trecho: "", dica: "Escreva o texto do script." });
    return { bloqueios, oportunidades, fortes };
  }
  bloqueios.push(...avisoLinguagem(t));
  for (const v of variaveisDoCorpo(t))
    if (!variavelConhecida(v))
      bloqueios.push({
        regra: "variavel",
        rotulo: `Variável desconhecida: {{${v}}}`,
        trecho: `{{${v}}}`,
        dica: "Use uma das variáveis da lista ou escreva o texto sem chaves.",
      });
  const semVar = t.replace(RE_VAR, " ");
  const dado = semVar.match(RE_TELEFONE) || semVar.match(RE_EMAIL) || semVar.match(RE_CPF);
  if (dado)
    bloqueios.push({
      regra: "dado_pessoal",
      rotulo: "Telefone ou dado pessoal no corpo",
      trecho: trechoDe(semVar, dado, 6),
      dica: "Dados do lead entram por variável, nunca escritos no texto.",
    });

  const abre = s.categoria === "abertura";
  const pergunta = t.match(RE_PERGUNTA_ABERTA);
  const perguntaDor = !!pergunta && RE_DOR_DESEJO.test(pergunta[0]);
  if (abre && !perguntaDor)
    oportunidades.push({
      regra: "abertura_sem_dor",
      rotulo: "Abertura sem pergunta aberta de dor ou desejo",
      trecho: primeiraFrase(t),
      dica: "Comece com uma pergunta aberta: “O que mais pesa na sua rotina hoje?”",
    });
  const perguntas = (semVar.match(/\?/g) || []).length;
  if (ehMensagem(s) && perguntas > 1)
    oportunidades.push({
      regra: "duas_perguntas",
      rotulo: "Mais de uma pergunta na mesma mensagem",
      trecho: t
        .split(/(?<=\?)/)
        .filter((x) => x.includes("?"))
        .slice(0, 2)
        .map((x) => x.trim())
        .join(" "),
      dica: "Uma pergunta por vez. Guarde a segunda para depois da resposta.",
    });
  if (s.canal === "mensagem" && t.length > 500)
    oportunidades.push({
      regra: "longa",
      rotulo: `Mensagem longa: ${t.length} caracteres`,
      trecho: t.slice(480, 520),
      dica: "No WhatsApp, até 500 caracteres. Divida ou corte.",
    });
  const listas = t.split("\n").filter((x) => /^\s*([-•*✅]|\d+[.)])\s+/.test(x)).length;
  const ent = t.match(RE_ENTREGAVEIS);
  if (abre && (ent || (ehMensagem(s) && listas >= 3)))
    oportunidades.push({
      regra: "entregaveis",
      rotulo: "Lista de entregáveis na abertura",
      trecho: ent ? trechoDe(t, ent) : t.split("\n").find((x) => /^\s*([-•*✅]|\d+[.)])/.test(x)) || "",
      dica: "Na abertura, descubra a dor. O que o MDR entrega aparece na call.",
    });
  const preco = semVar.match(RE_PRECO);
  if (preco)
    oportunidades.push({
      regra: "preco",
      rotulo: "Preço citado",
      trecho: trechoDe(semVar, preco),
      dica: "Valores ficam para a call: “Os valores a gente apresenta na call, com calma.”",
    });
  const agenda = RE_AGENDAMENTO.test(t);
  const chamaDecisor = RE_DECISOR.test(t);
  if (agenda && !chamaDecisor && !["decisor", "no_show", "pos_call"].includes(s.categoria))
    oportunidades.push({
      regra: "sem_decisor",
      rotulo: "Agendamento sem chamar quem decide junto",
      trecho: trechoDe(t, t.match(RE_AGENDAMENTO)),
      dica: "Inclua quem decide: “Quem decide isso com você consegue estar junto?”",
    });
  const ultimo =
    s.categoria === "follow_up" &&
    (s.dia === 14 || /\b(d14|último|ultimo|encerramento)\b/i.test(`${s.titulo} ${(s.tags || []).join(" ")}`));
  if (s.categoria === "follow_up" && !ultimo && (semVar.trim().length < 45 || !RE_VALOR.test(t)))
    oportunidades.push({
      regra: "followup_sem_valor",
      rotulo: "Follow-up sem valor",
      trecho: primeiraFrase(t),
      dica: "Leve algo útil: uma ideia, um caso da mesma especialidade, uma pergunta nova.",
    });
  if (ultimo && !RE_SAIDA_RESPEITOSA.test(t))
    oportunidades.push({
      regra: "sem_saida",
      rotulo: "Último follow-up sem saída respeitosa",
      trecho: primeiraFrase(t),
      dica: "Feche a porta com respeito: “Vou encerrar por aqui. Se fizer sentido, é só me chamar.”",
    });
  const caixa = semVar
    .split(/[^\p{L}]+/u)
    .filter((w) => w.length >= 4 && w === w.toUpperCase() && /\p{Lu}/u.test(w) && !SIGLAS.has(w));
  const emojis = (t.match(RE_EMOJI) || []).length;
  const excl = (t.match(/!/g) || []).length;
  if (caixa.length >= 2 || emojis > 3 || excl > 2 || /!!/.test(t))
    oportunidades.push({
      regra: "tom",
      rotulo: "Caixa-alta ou excesso de emoji e exclamação",
      trecho: caixa.slice(0, 3).join(" ") || (emojis > 3 ? `${emojis} emojis` : `${excl} exclamações`),
      dica: "Tom de conversa: frases normais, no máximo um emoji.",
    });

  if (perguntaDor && RE_PERGUNTA_ABERTA.test(t.slice(0, 160)))
    fortes.push({ regra: "dor_desejo", rotulo: "Começa por dor e desejo", trecho: pergunta![0].trim() });
  const ficha = t.match(/\{\{(dor|desejo|especialidade)\}\}/);
  if (ficha) fortes.push({ regra: "ficha", rotulo: "Usa a ficha do lead", trecho: ficha[0] });
  if (chamaDecisor)
    fortes.push({ regra: "decisor", rotulo: "Convida quem decide", trecho: trechoDe(t, t.match(RE_DECISOR)) });
  const passo = t.match(/\{\{dia_call\}\}[^.?!]*\{\{hora_call\}\}/) || t.match(DIAS);
  if (passo) fortes.push({ regra: "proximo_passo", rotulo: "Próximo passo com dia e hora", trecho: passo[0] });
  return { bloqueios, oportunidades, fortes };
}
export const podeAprovar = (s: Script) => validar(s).bloqueios.length === 0;

/* ---------- Aprovação e versões ---------- */
export type Papel = "gestor" | "sdr";
/** Texto em revisão: a proposta, quando há, ou o corpo. */
export const corpoEmRevisao = (s: Script) => s.proposta?.corpo ?? s.corpo;
export const statusEmRevisao = (s: Script) => s.proposta?.status ?? s.status;
export const versaoEmRevisao = (s: Script) => s.proposta?.versao ?? s.versao;

/**
 * Salva uma edição. Script aprovado ganha uma proposta de nova versão; a
 * anterior continua em uso. Rascunho e em validação mudam no lugar.
 */
export function editar(
  s: Script,
  mudancas: Partial<Pick<Script, "titulo" | "categoria" | "canal" | "etapas" | "objecao" | "tags" | "dia" | "variante">> & {
    corpo?: string;
  },
  autor: string,
  em: string = REGUA.agora,
): Script {
  const { corpo, ...meta } = mudancas;
  const n: Script = { ...s, ...meta };
  if (corpo === undefined || corpo === corpoEmRevisao(s)) return n;
  if (s.status === "aprovado")
    return {
      ...n,
      proposta: {
        versao: s.proposta?.versao ?? s.versao + 1,
        corpo,
        em,
        autor,
        status: s.proposta?.status === "em_validacao" ? "em_validacao" : "rascunho",
      },
    };
  if (s.status === "arquivado") throw new Error("Script arquivado não é editado. Restaure antes.");
  return { ...n, corpo, autor };
}
export function enviarParaValidacao(s: Script): Script {
  if (s.proposta) return { ...s, proposta: { ...s.proposta, status: "em_validacao" } };
  if (s.status !== "rascunho") throw new Error("Só um rascunho vai para validação.");
  return { ...s, status: "em_validacao" };
}
export function aprovar(s: Script, papel: Papel, quem: string, em: string = REGUA.agora, comentario?: string): Script {
  if (papel !== "gestor") throw new Error("Só o gestor aprova scripts.");
  const alvo = s.proposta ? { ...s, corpo: s.proposta.corpo } : s;
  if (statusEmRevisao(s) !== "em_validacao") throw new Error("Envie para validação antes de aprovar.");
  const v = validar(alvo);
  if (v.bloqueios.length) throw new Error(`Há ${v.bloqueios.length} bloqueio(s). Ajuste antes de aprovar.`);
  const comentarios = comentario
    ? [...(s.comentarios || []), { versao: versaoEmRevisao(s), autor: quem, texto: comentario, em }]
    : s.comentarios;
  if (s.proposta) {
    return {
      ...s,
      historico: [
        ...s.historico,
        { versao: s.proposta.versao, corpo: s.proposta.corpo, em, autor: s.proposta.autor, comentario },
      ],
      corpo: s.proposta.corpo,
      versao: s.proposta.versao,
      proposta: undefined,
      status: "aprovado",
      aprovado_por: quem,
      aprovado_em: em,
      comentarios,
    };
  }
  const historico = s.historico.some((h) => h.versao === s.versao)
    ? s.historico.map((h) => (h.versao === s.versao ? { ...h, corpo: s.corpo, comentario } : h))
    : [...s.historico, { versao: s.versao, corpo: s.corpo, em, autor: s.autor, comentario }];
  return { ...s, status: "aprovado", aprovado_por: quem, aprovado_em: em, historico, comentarios };
}
/** Devolve para ajuste, com o comentário do gestor. */
export function devolver(s: Script, papel: Papel, quem: string, texto: string, em: string = REGUA.agora): Script {
  if (papel !== "gestor") throw new Error("Só o gestor devolve scripts.");
  if (!texto.trim()) throw new Error("Escreva o comentário para a SDR.");
  const comentarios = [...(s.comentarios || []), { versao: versaoEmRevisao(s), autor: quem, texto, em }];
  if (s.proposta) return { ...s, proposta: { ...s.proposta, status: "rascunho" }, comentarios };
  return { ...s, status: "rascunho", comentarios };
}
export function comentar(s: Script, quem: string, texto: string, em: string = REGUA.agora): Script {
  if (!texto.trim()) return s;
  return { ...s, comentarios: [...(s.comentarios || []), { versao: versaoEmRevisao(s), autor: quem, texto, em }] };
}
export function arquivar(s: Script, papel: Papel): Script {
  if (papel !== "gestor") throw new Error("Só o gestor arquiva scripts.");
  return { ...s, status: "arquivado", proposta: undefined };
}
export function restaurar(s: Script, papel: Papel): Script {
  if (papel !== "gestor") throw new Error("Só o gestor restaura scripts.");
  return { ...s, status: "rascunho" };
}
export function descartarProposta(s: Script): Script {
  return { ...s, proposta: undefined };
}

/** Diferença simples por linha (LCS). */
export type LinhaDiff = { tipo: "igual" | "mais" | "menos"; texto: string };
export function diffLinhas(antes: string, depois: string): LinhaDiff[] {
  const a = antes.split("\n"),
    b = depois.split("\n");
  const m = a.length,
    n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--)
    for (let j = n - 1; j >= 0; j--)
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out: LinhaDiff[] = [];
  let i = 0,
    j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      out.push({ tipo: "igual", texto: a[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) out.push({ tipo: "menos", texto: a[i++] });
    else out.push({ tipo: "mais", texto: b[j++] });
  }
  while (i < m) out.push({ tipo: "menos", texto: a[i++] });
  while (j < n) out.push({ tipo: "mais", texto: b[j++] });
  return out;
}

/* ---------- Importação e exportação ---------- */
export type Lido = { script: Script; pendencias: string[] };
const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
const ETAPAS_ID: Etapa[] = [
  "novo",
  "contatado",
  "respondido",
  "qualificacao",
  "agendado",
  "call_feita",
  "vendido",
  "no-show",
  "perdido",
  "desqualificado",
  "agora_nao",
  "banco",
  "nao_contatar",
];
function categoriaDe(v: string): Categoria | null {
  const n = norm(v).replace(/[\s-]+/g, "_");
  const achada = CATEGORIAS.find((c) => c.id === n || norm(c.nome).replace(/[\s-]+/g, "_") === n);
  if (achada) return achada.id;
  const alias: Record<string, Categoria> = {
    prospeccao: "abertura",
    followup: "follow_up",
    quebra_de_objecao: "objecao",
    pos_reuniao: "pos_call",
    noshow: "no_show",
  };
  return alias[n] || null;
}
function canalDe(v: string): Canal | null {
  const n = norm(v);
  if (n.startsWith("mens") || n === "whatsapp" || n === "texto") return "mensagem";
  if (n.startsWith("aud")) return "audio";
  if (n.startsWith("lig")) return "ligacao";
  return null;
}
function etapaDe(v: string): Etapa | null {
  const n = norm(v).replace(/\s+/g, "_");
  const direto = ETAPAS_ID.find((e) => e === n || norm(nomeEtapa(e)).replace(/\s+/g, "_") === n);
  if (direto) return direto;
  if (n === "no_show" || n === "noshow") return "no-show";
  return null;
}
let seq = 0;
const novoId = (titulo: string) =>
  `imp-${norm(titulo).replace(/[^a-z0-9]+/g, "-").slice(0, 28)}-${(++seq).toString(36)}`;

function montar(campos: Record<string, string>, corpo: string, autor: string, em: string): Lido {
  const pendencias: string[] = [];
  const titulo = campos.titulo?.trim() || "";
  if (!titulo) pendencias.push("Sem título");
  const categoria = campos.categoria ? categoriaDe(campos.categoria) : null;
  if (!categoria) pendencias.push(campos.categoria ? `Categoria desconhecida: ${campos.categoria}` : "Sem categoria");
  const canal = campos.canal ? canalDe(campos.canal) : "mensagem";
  if (!canal) pendencias.push(`Canal desconhecido: ${campos.canal}`);
  const etapas: Etapa[] = [];
  for (const e of (campos.etapas || "").split(/[,;]/).map((x) => x.trim()).filter(Boolean)) {
    const id = etapaDe(e);
    if (id) etapas.push(id);
    else pendencias.push(`Etapa desconhecida: ${e}`);
  }
  const dia = campos.dia ? Number(String(campos.dia).replace(/\D/g, "")) : undefined;
  const script: Script = {
    id: campos.id?.trim() || novoId(titulo || "script"),
    titulo: titulo || "Script sem título",
    categoria: categoria || "follow_up",
    canal: canal || "mensagem",
    etapas,
    objecao: campos.objecao?.trim() || undefined,
    corpo: corpo.trim(),
    versao: 1,
    status: "em_validacao",
    autor,
    historico: [],
    tags: (campos.tags || "").split(",").map((x) => x.trim()).filter(Boolean),
    ...(Number.isFinite(dia) ? { dia } : {}),
  };
  if (categoria === "objecao" && !script.objecao) pendencias.push("Objeção sem tipo");
  const v = validar(script);
  for (const b of v.bloqueios) pendencias.push(b.rotulo);
  void em;
  return { script, pendencias };
}

/**
 * Lê .md, .txt (blocos com cabeçalho entre linhas ---) ou .json.
 * Tudo entra como "em validação"; nada entra aprovado.
 */
export function lerImportacao(texto: string, nomeArquivo = "", autor = "Importação", em: string = REGUA.agora): Lido[] {
  const t = texto.replace(/^﻿/, "").replace(/\r\n?/g, "\n");
  const json = /\.json$/i.test(nomeArquivo) || /^\s*[[{]/.test(t);
  if (json) {
    let dados: any;
    try {
      dados = JSON.parse(t);
    } catch {
      throw new Error("JSON inválido. Confira vírgulas e aspas.");
    }
    const lista: any[] = Array.isArray(dados) ? dados : Array.isArray(dados?.scripts) ? dados.scripts : [];
    if (!lista.length) throw new Error("Nenhum script encontrado no JSON.");
    return lista.map((o) =>
      montar(
        {
          titulo: o.titulo ?? "",
          categoria: o.categoria ?? "",
          canal: o.canal ?? "mensagem",
          etapas: Array.isArray(o.etapas) ? o.etapas.join(",") : o.etapas ?? "",
          objecao: o.objecao ?? "",
          tags: Array.isArray(o.tags) ? o.tags.join(",") : o.tags ?? "",
          dia: o.dia ?? "",
        },
        String(o.corpo ?? ""),
        autor,
        em,
      ),
    );
  }
  const linhas = t.split("\n");
  const blocos: { campos: Record<string, string>; corpo: string[] }[] = [];
  let i = 0;
  while (i < linhas.length) {
    if (linhas[i].trim() === "---") {
      const campos: Record<string, string> = {};
      let j = i + 1;
      let cabecalho = false;
      while (j < linhas.length && linhas[j].trim() !== "---") {
        const m = linhas[j].match(/^\s*([\p{L}_ ]+?)\s*:\s*(.*)$/u);
        if (m) {
          campos[norm(m[1]).replace(/\s+/g, "_")] = m[2].trim();
          cabecalho = true;
        } else if (linhas[j].trim()) {
          cabecalho = false;
          break;
        }
        j++;
      }
      if (cabecalho && j < linhas.length && linhas[j].trim() === "---") {
        blocos.push({ campos, corpo: [] });
        i = j + 1;
        continue;
      }
    }
    if (!blocos.length) blocos.push({ campos: {}, corpo: [] });
    blocos.at(-1)!.corpo.push(linhas[i]);
    i++;
  }
  // Comentários de documentação (linhas que começam com >) e títulos # são ignorados no corpo.
  const limpo = (b: { corpo: string[] }) =>
    b.corpo.filter((x) => !/^\s*>/.test(x) && !/^#{1,6}\s/.test(x)).join("\n");
  const uteis = blocos.filter((b) => Object.keys(b.campos).length || limpo(b).trim());
  if (!uteis.length) throw new Error("Nada para importar.");
  return uteis.map((b) => montar(b.campos, limpo(b), autor, em));
}
export const resumoImportacao = (l: Lido[]) => {
  const pend = l.filter((x) => x.pendencias.length).length;
  return `${l.length} ${l.length === 1 ? "script lido" : "scripts lidos"}, ${pend} com pendência`;
};
export function exportarJson(scripts: Script[]) {
  return JSON.stringify(
    {
      formato: "mdr-scripts",
      versao: 1,
      scripts: scripts.map(({ proposta: _p, ...s }) => s),
    },
    null,
    2,
  );
}
export function exportarMd(scripts: Script[]) {
  const blocos = scripts.map((s) =>
    [
      "---",
      `titulo: ${s.titulo}`,
      `categoria: ${s.categoria}`,
      `canal: ${s.canal}`,
      `etapas: ${s.etapas.join(", ")}`,
      ...(s.objecao ? [`objecao: ${s.objecao}`] : []),
      ...(s.dia !== undefined ? [`dia: D${s.dia}`] : []),
      ...(s.tags.length ? [`tags: ${s.tags.join(", ")}`] : []),
      `status: ${s.status}`,
      `versao: ${s.versao}`,
      "---",
      s.corpo,
      "",
    ].join("\n"),
  );
  return `# Biblioteca de scripts do MDR\n\n> Exportado da demonstração. Dados fictícios.\n\n${blocos.join("\n")}`;
}

/* ---------- Cobertura: etapa × categoria ---------- */
export type Requisito = { etapa: Etapa; categoria: Categoria; objecao?: string; rotulo: string };
export const REQUISITOS: Requisito[] = [
  { etapa: "novo", categoria: "abertura", rotulo: "Abertura" },
  { etapa: "contatado", categoria: "follow_up", rotulo: "Follow-up" },
  { etapa: "respondido", categoria: "qualificacao", rotulo: "Qualificação" },
  { etapa: "qualificacao", categoria: "decisor", rotulo: "Convite ao decisor" },
  { etapa: "agendado", categoria: "confirmacao", rotulo: "Confirmação" },
  { etapa: "no-show", categoria: "no_show", rotulo: "No-show" },
  { etapa: "call_feita", categoria: "pos_call", rotulo: "Pós-call" },
  { etapa: "banco", categoria: "reengajamento", rotulo: "Reengajamento" },
  { etapa: "vendido", categoria: "indicacao", rotulo: "Pedido de indicação" },
];
export const ETAPAS_COBERTURA: Etapa[] = [
  "novo",
  "contatado",
  "respondido",
  "qualificacao",
  "agendado",
  "call_feita",
  "vendido",
  "no-show",
  "agora_nao",
  "banco",
];
export const aprovados = (ss: Script[]) => ss.filter((s) => s.status === "aprovado");
export function cobertura(ss: Script[]) {
  const ok = aprovados(ss);
  const matriz = ETAPAS_COBERTURA.map((etapa) => ({
    etapa,
    celulas: CATEGORIAS.map((c) => ({
      categoria: c.id,
      n: ok.filter((s) => s.categoria === c.id && s.etapas.includes(etapa)).length,
      exigida: REQUISITOS.some((r) => r.etapa === etapa && r.categoria === c.id),
    })),
  }));
  const lacunas: { texto: string; etapa?: Etapa; categoria: Categoria; objecao?: string }[] = [];
  for (const r of REQUISITOS)
    if (!ok.some((s) => s.categoria === r.categoria && s.etapas.includes(r.etapa)))
      lacunas.push({
        texto: `Sem script aprovado para ${r.rotulo} (${nomeEtapa(r.etapa)})`,
        etapa: r.etapa,
        categoria: r.categoria,
      });
  for (const o of OBJECOES)
    if (!ok.some((s) => s.categoria === "objecao" && norm(s.objecao || "") === norm(o)))
      lacunas.push({ texto: `Objeção “${o}” sem resposta aprovada`, categoria: "objecao", objecao: o });
  return { matriz, lacunas };
}

/* ---------- Uso na conversa ---------- */
/** Categoria de script que serve a cada próximo passo do copiloto. */
export const CATEGORIA_DO_PASSO: Record<string, Categoria[]> = {
  responder: ["qualificacao", "decisor", "objecao"],
  confirmar_decisor: ["decisor", "confirmacao"],
  requalificar: ["qualificacao"],
  agendar: ["decisor", "qualificacao"],
  followup: ["follow_up"],
  indicacao: ["indicacao"],
  retomar: ["reengajamento"],
  marcar_call: ["no_show", "pos_call"],
};
export type OpcaoScript = { script: Script; motivo: string };
/**
 * Scripts aprovados para a busca rápida: primeiro os do próximo passo e da
 * etapa atual, depois os demais.
 */
export function scriptsParaLead(
  ss: Script[],
  l: Lead,
  acao?: string,
  diaFollowup?: number,
): OpcaoScript[] {
  if (l.nao_contatar) return [];
  const cats = (acao && CATEGORIA_DO_PASSO[acao]) || [];
  const peso = (s: Script) => {
    let p = 0;
    if (diaFollowup !== undefined && s.categoria === "follow_up" && s.dia === diaFollowup) p += 8;
    if (cats.includes(s.categoria)) p += 4 - cats.indexOf(s.categoria) * 0.5;
    if (s.etapas.includes(l.etapa)) p += 3;
    if (s.canal === "ligacao") p -= 1;
    return p;
  };
  return aprovados(ss)
    .map((s) => ({ s, p: peso(s) }))
    .sort((a, b) => b.p - a.p || a.s.titulo.localeCompare(b.s.titulo))
    .map(({ s, p }) => ({
      script: s,
      motivo:
        diaFollowup !== undefined && s.dia === diaFollowup && s.categoria === "follow_up"
          ? `Follow-up D${diaFollowup}`
          : p >= 4 && cats.includes(s.categoria)
            ? "Próximo passo"
            : s.etapas.includes(l.etapa)
              ? `Etapa ${nomeEtapa(l.etapa)}`
              : "",
    }));
}
/* ---------- Variantes A/B/C (reunião de 13/11) ---------- */
/** Mesmo passo: categoria, objeção, dia da cadência e canal. */
export const grupoDaVariante = (s: Script) => `${s.categoria}|${s.objecao || ""}|${s.dia ?? ""}|${s.canal}`;
const hashLead = (id: string) => [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
/**
 * Variantes aprovadas do mesmo passo se revezam: cada lead recebe sempre a
 * mesma, pela conta do id. Script sem variante, ou sozinho no grupo, segue igual.
 */
export function varianteParaLead(ss: Script[], base: Script, leadId: string): Script {
  if (!base.variante) return base;
  const grupo = aprovados(ss)
    .filter((s) => s.variante && grupoDaVariante(s) === grupoDaVariante(base))
    .sort((a, b) => a.variante!.localeCompare(b.variante!));
  return grupo.length > 1 ? grupo[hashLead(leadId) % grupo.length] : base;
}
/** Variantes do mesmo passo, com o status de cada uma. */
export function variantesDoGrupo(ss: Script[], base: Script): Script[] {
  return ss
    .filter((s) => s.variante && s.status !== "arquivado" && grupoDaVariante(s) === grupoDaVariante(base))
    .sort((a, b) => a.variante!.localeCompare(b.variante!));
}
/** O script aprovado que o copiloto sugere para o próximo passo. */
export function scriptDaEtapa(ss: Script[], l: Lead, acao: string, diaFollowup?: number): OpcaoScript | null {
  const op = scriptsParaLead(ss, l, acao, diaFollowup).filter((o) => o.script.canal !== "ligacao");
  const primeiro = op[0];
  if (!primeiro || !primeiro.motivo) return null;
  const v = varianteParaLead(ss, primeiro.script, l.id);
  return v === primeiro.script ? primeiro : { script: v, motivo: `${primeiro.motivo}, variante ${v.variante}` };
}
/** Objeção da ficha ainda não tratada e a resposta aprovada para ela. */
export function respostaParaObjecao(ss: Script[], l: Lead): { objecao: string; script: Script } | null {
  const f = fatosEfetivos(l);
  for (const o of f?.objecoes || []) {
    if (o.tratada) continue;
    const tipo = tipoObjecao(`${o.tipo} ${o.texto}`);
    if (!tipo) continue;
    const s = aprovados(ss).find((x) => x.categoria === "objecao" && norm(x.objecao || "") === norm(tipo));
    if (s) return { objecao: tipo, script: s };
  }
  return null;
}
/** Todos os tipos de objeção que o texto toca, na ordem de prioridade. */
export function tiposObjecao(t: string): string[] {
  const n = norm(t);
  const out: string[] = [];
  const add = (cond: boolean, tipo: string) => cond && !out.includes(tipo) && out.push(tipo);
  add(/pre[cç]o|valor|caro|investi|dinheiro|custo/.test(n), "preço");
  add(/conjuge|socio|socia|esposa|marido|decid/.test(n), "cônjuge ou sócio");
  add(/pensar|ver depois|analisar/.test(n), "vou pensar");
  add(/tempo|corrid|agenda cheia|sem tempo/.test(n), "tempo");
  add(/cidade|interior|pequena/.test(n), "cidade pequena");
  add(/agencia|ja tentei|ja tentou|nao funcionou/.test(n), "já tentou agência");
  add(/vergonha|exposi|aparecer|timid/.test(n), "vergonha");
  add(/especialidade|minha area/.test(n), "especialidade");
  add(/confian|nunca fiz|nao confio|golpe/.test(n), "não confia");
  return out;
}
/** Classifica um texto de objeção no tipo principal da biblioteca. */
export const tipoObjecao = (t: string): string | null => tiposObjecao(t)[0] || null;

/* ---------- Rascunho do playbook (no lugar de "Gerar com IA") ---------- */
const RASCUNHOS: Record<Categoria, string> = {
  abertura: "Oi, {{nome}}! Sou a {{meu_nome}}, do MDR. O que mais pesa na sua rotina hoje?",
  follow_up:
    "{{nome}}, separei uma ideia que costuma ajudar quem é de {{especialidade}}: mapear as horas de plantão antes de mexer na escala. Faz sentido pra você?",
  qualificacao: "{{nome}}, pra eu entender seu momento: o que precisa mudar primeiro na sua rotina?",
  decisor:
    "{{nome}}, quem decide isso junto com você? Se fizer sentido, a gente marca a call com {{decisor}} também.",
  objecao: "Faz sentido, {{nome}}. O que mais pesa nessa dúvida pra você?",
  confirmacao:
    "Oi, {{nome}}! Confirmando nossa call de {{dia_call}} às {{hora_call}}, com {{decisor}}. Segue de pé?",
  no_show:
    "{{nome}}, senti sua falta na call. Imprevisto acontece. Qual dia fica melhor pra remarcarmos com {{decisor}}?",
  reengajamento: "Oi, {{nome}}! Faz um tempo que conversamos. O que mudou na sua rotina desde então?",
  pos_call: "{{nome}}, obrigada pela conversa de hoje. O que ficou mais claro pra você depois da call?",
  indicacao:
    "{{nome}}, que bom te ver começando! Tem algum colega que também quer mudar a rotina? Posso chamar com cuidado, citando você.",
  nutricao: "{{nome}}, até a nossa call de {{dia_call}}, separei um caso parecido com o seu pra você ver com calma. Quer que eu te mande?",
};
export function rascunhoPlaybook(categoria: Categoria, autor: string, em: string = REGUA.agora): Script {
  return {
    id: `rasc-${categoria}-${(++seq).toString(36)}`,
    titulo: `Rascunho do playbook: ${nomeCategoria(categoria)}`,
    categoria,
    canal: "mensagem",
    etapas: REQUISITOS.filter((r) => r.categoria === categoria).map((r) => r.etapa),
    corpo: RASCUNHOS[categoria],
    versao: 1,
    status: "rascunho",
    autor,
    historico: [],
    tags: ["rascunho do playbook"],
    ...(categoria === "objecao" ? { objecao: "vou pensar" } : {}),
    ...(em ? {} : {}),
  };
}
export function novoScript(autor: string, base: Partial<Script> = {}): Script {
  return {
    id: `novo-${(++seq).toString(36)}-${Date.now().toString(36).slice(-4)}`,
    titulo: "",
    categoria: "abertura",
    canal: "mensagem",
    etapas: [],
    corpo: "",
    versao: 1,
    status: "rascunho",
    autor,
    historico: [],
    tags: [],
    ...base,
  };
}
