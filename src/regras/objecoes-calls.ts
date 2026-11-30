/**
 * Biblioteca de objeções das calls: detecção por palavra-chave das 12
 * objeções, com o trecho, contagem por resultado da call, resposta
 * recomendada e como a SDR previne. Funções puras; a transcrição importada
 * fica só na memória da sessão.
 * Autor: Pedro.
 */
export type ResultadoCall = "Fechada" | "Com sinal" | "Perdida" | "Remarcada";
export const RESULTADOS_CALL: ResultadoCall[] = ["Fechada", "Com sinal", "Perdida", "Remarcada"];
export type ObjecaoCall = { id: number; titulo: string; padroes: RegExp[]; resposta: string; prevencao: string };

export const OBJECOES_CALL: ObjecaoCall[] = [
  {
    id: 1,
    titulo: "Preciso falar com meu marido / meus pais",
    padroes: [/(falar|conversar|ver|decidir) com (o |a )?(meu|minha) (marido|esposa|mulher|pai|m[aã]e|s[oó]ci[oa])/i, /meus pais/i, /(meu|minha) s[oó]ci[oa] precisa/i],
    resposta: "Faz sentido decidir junto; por isso quem decide vai pra reunião. Marca com os dois.",
    prevencao: "Perguntar quem decide e só agendar com essa pessoa.",
  },
  {
    id: 2,
    titulo: "Não tenho limite no cartão nem o valor no Pix",
    padroes: [/limite (no|do) cart[aã]o/i, /n[aã]o tenho (o valor|esse valor)( no pix)?/i, /n[aã]o tenho limite/i],
    resposta: "Isola (“Tirando a forma de pagar, você quer entrar?”) e divide entre Pix e cartão. Flexível na forma, nunca no total.",
    prevencao: "Perguntar como costuma pagar um investimento grande.",
  },
  {
    id: 3,
    titulo: "Acabei de fazer outro investimento",
    padroes: [/acabei de (fazer|investir|comprar)/i, /fiz um investimento/i, /investi (agora|recentemente)/i],
    resposta: "Esse investimento precisa de paciente pra se pagar. Primeiro método, depois estrutura.",
    prevencao: "Perguntar se fez investimento grande nos últimos meses.",
  },
  {
    id: 4,
    titulo: "O preço me pegou de surpresa",
    padroes: [/(pre[cç]o|valor) me pegou/i, /n[aã]o esperava (esse|um) valor/i, /achei (muito )?caro/i, /(muito|bem) mais caro/i],
    resposta: "Volta pro problema do lead e compara com o custo de continuar como está, sem prometer retorno.",
    prevencao: "Faixa de investimento antes da reunião.",
  },
  {
    id: 5,
    titulo: "Ainda não tenho pacientes e me preocupo com as parcelas",
    padroes: [/(ainda )?n[aã]o tenho pacientes/i, /parcelas? (me )?preocupa/i, /preocupo com as parcelas/i],
    resposta: "Está aqui pra aprender a ter essa carteira. Case de quem começou do mesmo ponto.",
    prevencao: "Colher faturamento e quanto consegue investir por mês.",
  },
  {
    id: 6,
    titulo: "Nunca fiz mentoria, dá medo, cansei de coach",
    padroes: [/nunca fiz mentoria/i, /d[aá] medo/i, /cansei de coach/i],
    resposta: "Valida o medo e oferece conversar com um mentorado da mesma especialidade ou fase.",
    prevencao: "Mandar dois cases antes.",
  },
  {
    id: 7,
    titulo: "Preciso pensar",
    padroes: [/preciso pensar/i, /vou pensar/i, /deixa eu pensar/i],
    resposta: "“Pensar sobre o quê?” Se falta informação, responde; se é prazo, marca a data.",
    prevencao: "Prazo do formulário; quem marcou 3 meses é nutrido antes.",
  },
  {
    id: 8,
    titulo: "Agora não é o momento",
    padroes: [/n[aã]o [eé] o momento/i, /agora n[aã]o d[aá]/i, /n[aã]o [eé] a hora/i],
    resposta: "“O que precisa mudar?” Se é tempo de formado ou dinheiro, vai pra nutrição ou Mesa Redonda, sem remarcar.",
    prevencao: "Perguntar tempo de formado e se atende no particular.",
  },
  {
    id: 9,
    titulo: "Já tentei agência, vocês fazem por mim?",
    padroes: [/j[aá] (tentei|contratei|fiz) (com )?(uma )?ag[eê]ncia/i, /voc[eê]s fazem por mim/i],
    resposta: "Aqui aprende o jogo do digital; quem sabe o que pedir não fica refém.",
    prevencao: "Perguntar o que já tentou.",
  },
  {
    id: 10,
    titulo: "Se eu largar o plantão, fico sem caixa",
    padroes: [/fico sem caixa/i, /(largar|sair d)o plant[aã]o.{0,30}(caixa|dinheiro|renda)/i],
    resposta: "Ninguém larga tudo no primeiro dia: um dia fixo pro consultório e o plantão segue.",
    prevencao: "Perguntar plantões por mês e quanto da renda depende deles.",
  },
  {
    id: 11,
    titulo: "Minha cidade é pequena",
    padroes: [/cidade [eé] pequena/i, /cidade pequena/i, /cidade do interior/i],
    resposta: "Dá pra ser o nome que todo mundo conhece. Case de cidade parecida.",
    prevencao: "Anotar a cidade; o closer separa o case.",
  },
  {
    id: 12,
    titulo: "Tem alguém que não deu certo?",
    padroes: [/algu[eé]m que n[aã]o deu certo/i, /tem gente que n[aã]o deu certo/i, /n[aã]o deu certo pra algu[eé]m/i],
    resposta: "Curto e com verdade: tem quem não aplicou; resultado depende de aplicação. Por isso a gente escolhe quem entra.",
    prevencao: "Mandar depoimentos autorizados antes.",
  },
];

export const PERGUNTAS_PREVENCAO: { pergunta: string; evita: number[] }[] = [
  { pergunta: "Quem decide com você e pode estar na reunião?", evita: [1] },
  { pergunta: "Como você costuma pagar um investimento desse porte?", evita: [2] },
  { pergunta: "Fez algum investimento grande nos últimos meses?", evita: [3] },
  { pergunta: "Você viu a faixa de investimento da mentoria?", evita: [4] },
  { pergunta: "Quanto você fatura hoje e quantos plantões faz por mês?", evita: [5, 10] },
  { pergunta: "Quando quer começar: agora, 30 dias ou 3 meses?", evita: [7, 8] },
  { pergunta: "O que você já tentou: agência, curso, consultoria?", evita: [9] },
  { pergunta: "Qual a sua cidade e a sua especialidade?", evita: [6, 11] },
];

export type Achado = { objecao: number; trecho: string };
/**
 * Detecta as objeções nas falas do lead (linhas "Lead:"). Se a transcrição não
 * marca quem fala, lê o texto todo. Uma vez por objeção, com o primeiro trecho.
 */
export function detectarObjecoes(texto: string): Achado[] {
  const linhas = texto.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const marcadas = linhas.filter((l) => /^(lead|m[eé]dic[oa]|doutor[a]?|dr[a]?\.?)\s*:/i.test(l));
  const falas = (marcadas.length ? marcadas : linhas).map((l) => l.replace(/^[^:]{1,20}:\s*/, ""));
  const out: Achado[] = [];
  for (const o of OBJECOES_CALL)
    for (const f of falas) {
      if (o.padroes.some((p) => p.test(f))) {
        out.push({ objecao: o.id, trecho: f });
        break;
      }
    }
  return out;
}

/** Igualdade do conteúdo, independente de caixa, acentos e espaços da importação. */
export function normalizarTranscricao(texto: string): string {
  return texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
}

export type CallAnalisada = { id: string; nome: string; resultado: ResultadoCall; achados: Achado[]; textoNormalizado: string };
export function analisarCall(id: string, nome: string, texto: string, resultado: ResultadoCall): CallAnalisada {
  return { id, nome, resultado, achados: detectarObjecoes(texto), textoNormalizado: normalizarTranscricao(texto) };
}

/** A mesma transcrição não vira outra call por receber nome ou resultado diferente. */
export function callJaImportada(calls: CallAnalisada[], texto: string): boolean {
  const normalizado = normalizarTranscricao(texto);
  return Boolean(normalizado) && calls.some((c) => c.textoNormalizado === normalizado);
}

export type LinhaBiblioteca = ObjecaoCall & {
  calls: number;
  resultados: Record<ResultadoCall, number>;
  exemplo: string;
  perguntas: string[];
};
/** Biblioteca: as 12 objeções com contagem, resultados, exemplo e prevenção. */
export function bibliotecaDeObjecoes(calls: CallAnalisada[]): LinhaBiblioteca[] {
  return OBJECOES_CALL.map((o) => {
    const com = calls.filter((c) => c.achados.some((a) => a.objecao === o.id));
    const resultados = Object.fromEntries(RESULTADOS_CALL.map((r) => [r, com.filter((c) => c.resultado === r).length])) as Record<ResultadoCall, number>;
    return {
      ...o,
      calls: com.length,
      resultados,
      exemplo: com[0]?.achados.find((a) => a.objecao === o.id)?.trecho || "",
      perguntas: PERGUNTAS_PREVENCAO.filter((p) => p.evita.includes(o.id)).map((p) => p.pergunta),
    };
  }).sort((a, b) => b.calls - a.calls || a.id - b.id);
}
