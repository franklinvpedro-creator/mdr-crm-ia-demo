/**
 * Indicação com código: cada embaixador tem um código, um link ig.me e um
 * link do formulário com ref=emb_<código>. O lead que chega por eles entra
 * com origem Embaixador, e o ranking conta leads, calls e vendas por código.
 * Reunião de 13/11: três categorias de quem indica (Embaixadores, Mentorados
 * e Tools), pelo prefixo do ref (emb_, men_, tools_), sem mexer na lista
 * fechada de origens. O cliente da base que indica um colega fica em
 * indicado_por. Pedidos de indicação por SDR: evento "indicacao" (pediu) ou
 * mensagem com script de indicação.
 * Funções puras; nenhum link é aberto.
 * Autor: Pedro.
 */
import type { Evento, Lead } from "../modelo";
import { LINK_FORMULARIO } from "./instagram";
import { aplicarEvento, ms } from "./motor";
import dados from "../dados/embaixadores.json";
import outros from "../dados/indicadores.json";
import demo from "../dados/indicacoes-demo.json";
import scriptsBase from "../dados/scripts.json";

export type Embaixador = { codigo: string; nome: string; especialidade: string; desde: string };
export const EMBAIXADORES = dados as Embaixador[];
/** Perfil fictício do MDR no Instagram, usado só para montar o link ig.me. */
export const PERFIL_IG = "mdr.exemplo";

const slug = (t: string) =>
  t
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/^(dra?\.?\s+)/, "")
    .split(/\s+/)[0]
    .replace(/[^a-z0-9]/g, "");
/** Código curto e único a partir do nome: "Dra. Ana Lírio" → "ana"; se já existe, "ana2". */
export function gerarCodigo(nome: string, existentes: string[] = EMBAIXADORES.map((e) => e.codigo)): string {
  const base = slug(nome) || "emb";
  let c = base,
    n = 2;
  while (existentes.includes(c)) c = `${base}${n++}`;
  return c;
}
export const refDoEmbaixador = (codigo: string) => `emb_${codigo}`;
export const linksDoEmbaixador = (codigo: string) => ({
  igme: `https://ig.me/m/${PERFIL_IG}?ref=${refDoEmbaixador(codigo)}`,
  formulario: `${LINK_FORMULARIO}?ref=${refDoEmbaixador(codigo)}`,
});
/** Código do embaixador do lead: pelo ref ou pela sub_origem. */
export function codigoDoLead(l: Lead): string | null {
  if (l.origem !== "Embaixador") return null;
  const m = (l.ref || "").toLowerCase().match(/^emb_([a-z0-9_-]+)$/);
  return m ? m[1] : l.sub_origem || null;
}
export type LinhaRanking = { embaixador: Embaixador | null; codigo: string; leads: number; calls: number; vendas: number };
/** Ranking por embaixador: vendas, depois calls, depois leads. Indicação sem código aparece à parte. */
export function rankingEmbaixadores(leads: Lead[], embaixadores: Embaixador[] = EMBAIXADORES): LinhaRanking[] {
  const linhas: LinhaRanking[] = embaixadores.map((e) => ({ embaixador: e, codigo: e.codigo, leads: 0, calls: 0, vendas: 0 }));
  const sem: LinhaRanking = { embaixador: null, codigo: "sem código", leads: 0, calls: 0, vendas: 0 };
  for (const l of leads) {
    if (l.origem !== "Embaixador") continue;
    const c = codigoDoLead(l);
    const alvo = linhas.find((x) => x.codigo === c) || sem;
    alvo.leads++;
    if (l.calls.length) alvo.calls++;
    if (l.pagamentos.length) alvo.vendas++;
  }
  const ordenado = linhas.sort((a, b) => b.vendas - a.vendas || b.calls - a.calls || b.leads - a.leads || a.codigo.localeCompare(b.codigo));
  return sem.leads ? [...ordenado, sem] : ordenado;
}

/* ---------- Reunião de 13/11: categorias, ranking e pedidos por SDR ---------- */
export type CategoriaIndicacao = "embaixador" | "mentorado" | "tools";
export const CATEGORIAS_INDICACAO: { id: CategoriaIndicacao; nome: string; prefixo: string; descricao: string }[] = [
  { id: "embaixador", nome: "Embaixadores", prefixo: "emb", descricao: "Médicos parceiros com código próprio." },
  { id: "mentorado", nome: "Mentorados", prefixo: "men", descricao: "Quem já é aluno e indica um colega." },
  { id: "tools", nome: "Tools", prefixo: "tools", descricao: "Indicações que chegam pelo Tools." },
];
export const nomeCategoria = (c: CategoriaIndicacao | "outros") =>
  c === "outros" ? "Sem categoria" : CATEGORIAS_INDICACAO.find((x) => x.id === c)!.nome;
export type Indicador = Embaixador & { categoria: CategoriaIndicacao };
/** Embaixadores, mentorados e Tools, todos fictícios. */
export const INDICADORES: Indicador[] = [
  ...EMBAIXADORES.map((e) => ({ ...e, categoria: "embaixador" as const })),
  ...(outros as Indicador[]),
];
const prefixo = (c: CategoriaIndicacao) => CATEGORIAS_INDICACAO.find((x) => x.id === c)!.prefixo;
export const refDoIndicador = (c: CategoriaIndicacao, codigo: string) => `${prefixo(c)}_${codigo}`;
export const linksDoIndicador = (c: CategoriaIndicacao, codigo: string) => ({
  igme: `https://ig.me/m/${PERFIL_IG}?ref=${refDoIndicador(c, codigo)}`,
  formulario: `${LINK_FORMULARIO}?ref=${refDoIndicador(c, codigo)}`,
});
/** Categoria e código pelo ref: "men_teo" → mentorado, teo. "bio" ou vazio → null. */
export function lerRef(ref?: string | null): { categoria: CategoriaIndicacao; codigo: string } | null {
  const m = (ref || "").toLowerCase().match(/^(emb|men|tools)_([a-z0-9_-]+)$/);
  if (!m) return null;
  return { categoria: CATEGORIAS_INDICACAO.find((c) => c.prefixo === m[1])!.id, codigo: m[2] };
}
export const cliente = (l: Lead) => l.pagamentos.length > 0 && l.etapa !== "perdido";
export type Indicado = {
  lead: Lead;
  /** "outros": veio por indicação, mas sem categoria (sem código e sem cliente da base). */
  categoria: CategoriaIndicacao | "outros";
  /** Código do indicador ou id do cliente que indicou; null quando não se sabe. */
  codigo: string | null;
  indicador: string;
};
/**
 * Quem indicou o lead. Ordem: ref com prefixo, cliente da base (indicado_por),
 * origem Embaixador (sub_origem) e, por fim, origem Indicação sem quem indicou.
 * Lead que não veio por indicação devolve null.
 */
export function indicacaoDoLead(l: Lead, leads: Lead[] = [], indicadores: Indicador[] = INDICADORES): Indicado | null {
  const r = lerRef(l.ref);
  if (r) {
    const i = indicadores.find((x) => x.categoria === r.categoria && x.codigo === r.codigo);
    return { lead: l, categoria: r.categoria, codigo: r.codigo, indicador: i?.nome || `Código ${refDoIndicador(r.categoria, r.codigo)}` };
  }
  if (l.indicado_por) {
    const quem = leads.find((x) => x.id === l.indicado_por);
    return { lead: l, categoria: quem && cliente(quem) ? "mentorado" : "outros", codigo: l.indicado_por, indicador: quem?.nome || l.indicado_por };
  }
  if (l.origem === "Embaixador") {
    const c = l.sub_origem || null;
    const i = c ? indicadores.find((x) => x.categoria === "embaixador" && x.codigo === c) : undefined;
    return { lead: l, categoria: "embaixador", codigo: c, indicador: i?.nome || (c ? `Código emb_${c}` : "Embaixador sem código") };
  }
  if (l.origem === "Indicação") {
    const nome = fatosQuemIndicou(l);
    return { lead: l, categoria: "outros", codigo: null, indicador: nome || "Sem quem indicou" };
  }
  return null;
}
/** Nome de quem indicou dito na conversa (análise), quando não há código. */
function fatosQuemIndicou(l: Lead): string {
  const a = [...l.eventos].reverse().find((e) => e.tipo === "analise")?.payload?.analise;
  return a?.fatos?.quem_indicou?.nome || "";
}
export const indicados = (leads: Lead[], indicadores: Indicador[] = INDICADORES) =>
  leads.map((l) => indicacaoDoLead(l, leads, indicadores)).filter((x): x is Indicado => !!x);
export type LinhaIndicador = {
  categoria: CategoriaIndicacao;
  /** Código do indicador, id do cliente que indicou ou null (sem código). */
  codigo: string | null;
  nome: string;
  detalhe: string;
  /** Cliente da base que indicou: sem código e sem link. */
  cliente: boolean;
  indicados: number;
  calls: number;
  vendas: number;
  /** Vendas sobre indicados, em %. Null sem indicado. */
  conversao: number | null;
};
const fechar = (x: Omit<LinhaIndicador, "conversao">): LinhaIndicador => ({ ...x, conversao: x.indicados ? Math.round((x.vendas / x.indicados) * 100) : null });
/** Ranking de uma categoria: vendas, depois calls, depois indicados. Só para o gestor. */
export function rankingPorCategoria(leads: Lead[], categoria: CategoriaIndicacao, indicadores: Indicador[] = INDICADORES): LinhaIndicador[] {
  const base = (i: Indicador) => ({ categoria, codigo: i.codigo, nome: i.nome, detalhe: i.especialidade, cliente: false, indicados: 0, calls: 0, vendas: 0 });
  const linhas = new Map<string, Omit<LinhaIndicador, "conversao">>();
  for (const i of indicadores.filter((x) => x.categoria === categoria)) linhas.set(i.codigo, base(i));
  for (const x of indicados(leads, indicadores)) {
    if (x.categoria !== categoria) continue;
    const chave = x.codigo || "sem-codigo";
    if (!linhas.has(chave)) {
      const quem = x.lead.indicado_por ? leads.find((l) => l.id === x.lead.indicado_por) : undefined;
      linhas.set(chave, {
        categoria,
        codigo: x.codigo,
        nome: x.codigo ? x.indicador : "Indicação sem código",
        detalhe: quem ? `Cliente da base (${quem.id})` : x.codigo ? "Código sem cadastro" : "Lead sem ref",
        cliente: !!quem,
        indicados: 0,
        calls: 0,
        vendas: 0,
      });
    }
    const alvo = linhas.get(chave)!;
    alvo.indicados++;
    if (x.lead.calls.length) alvo.calls++;
    if (x.lead.pagamentos.length) alvo.vendas++;
  }
  const todas = [...linhas.values()].map(fechar);
  const sem = todas.filter((l) => !l.codigo);
  return [
    ...todas
      .filter((l) => l.codigo)
      .sort((a, b) => b.vendas - a.vendas || b.calls - a.calls || b.indicados - a.indicados || a.codigo!.localeCompare(b.codigo!)),
    ...sem,
  ];
}
export function resumoCategorias(leads: Lead[], indicadores: Indicador[] = INDICADORES) {
  const lista = indicados(leads, indicadores);
  return [...CATEGORIAS_INDICACAO.map((c) => c.id), "outros" as const].map((c) => {
    const d = lista.filter((x) => x.categoria === c);
    const vendas = d.filter((x) => x.lead.pagamentos.length).length;
    return {
      categoria: c,
      indicados: d.length,
      calls: d.filter((x) => x.lead.calls.length).length,
      vendas,
      conversao: d.length ? Math.round((vendas / d.length) * 100) : null,
    };
  });
}

/* ---------- Pedidos de indicação por SDR (item 09) ---------- */
/** Scripts de indicação da base. Os criados na App entram pelo parâmetro. */
export const SCRIPTS_INDICACAO = new Set(
  (scriptsBase as { id: string; categoria: string }[]).filter((s) => s.categoria === "indicacao").map((s) => s.id),
);
export type Pedido = { em: string; sdr: string; como: "registro" | "script" };
/** Pedidos do lead: evento "indicacao" (pediu) ou mensagem da SDR com script de indicação. */
export function pedidosDeIndicacao(l: Lead, scriptsIndicacao: Set<string> = SCRIPTS_INDICACAO): Pedido[] {
  return l.eventos
    .filter(
      (e) =>
        (e.tipo === "indicacao" && e.payload?.acao === "pediu") ||
        (e.tipo === "mensagem" && e.direcao === "saida" && scriptsIndicacao.has(e.payload?.script_id)),
    )
    .map((e) => ({ em: e.em, sdr: e.autor.id, como: e.tipo === "indicacao" ? ("registro" as const) : ("script" as const) }));
}
export type LinhaIndicacaoSdr = {
  sdr: string;
  clientes: number;
  /** Clientes ou leads a quem a SDR pediu indicação. */
  pedidos: number;
  responderam: number;
  /** Leads novos que vieram desses pedidos (indicado_por). */
  obtidas: number;
  vendas: number;
  /** Leads de indicação na carteira da SDR. */
  recebidos: number;
  /** Desses, quantos têm quem indicou registrado. */
  comIndicador: number;
};
export function indicacaoPorSdr(leads: Lead[], sdrs: string[], scriptsIndicacao: Set<string> = SCRIPTS_INDICACAO): LinhaIndicacaoSdr[] {
  return sdrs.map((sdr) => {
    const pedidos = leads
      .map((l) => ({ l, p: pedidosDeIndicacao(l, scriptsIndicacao).filter((x) => x.sdr === sdr) }))
      .filter((x) => x.p.length);
    const responderam = pedidos.filter(({ l, p }) =>
      l.eventos.some((e) => e.direcao === "entrada" && ["mensagem", "audio"].includes(e.tipo) && ms(e.em) > ms(p[0].em)),
    );
    const ids = new Set(pedidos.map((x) => x.l.id));
    const obtidas = leads.filter((l) => l.indicado_por && ids.has(l.indicado_por));
    const recebidos = leads.filter((l) => l.sdr_id === sdr && indicacaoDoLead(l, leads));
    return {
      sdr,
      clientes: leads.filter((l) => l.sdr_id === sdr && cliente(l)).length,
      pedidos: pedidos.length,
      responderam: responderam.length,
      obtidas: obtidas.length,
      vendas: obtidas.filter((l) => l.pagamentos.length).length,
      recebidos: recebidos.length,
      comIndicador: recebidos.filter((l) => !!indicacaoDoLead(l, leads)!.codigo).length,
    };
  });
}

/* ---------- Dados fictícios da demonstração (só a App aplica) ---------- */
type Demo = { leads: Record<string, { ref?: string; indicado_por?: string }>; eventos: Evento[] };
export function aplicarIndicacoesDemo(leads: Lead[]): Lead[] {
  const d = demo as unknown as Demo;
  return leads.map((l) => {
    const extra = d.leads[l.id];
    const base = extra ? { ...l, ...extra } : l;
    return d.eventos
      .filter((e) => e.lead_id === l.id)
      .sort((a, b) => ms(a.em) - ms(b.em))
      .reduce((x, e) => aplicarEvento(x, e), base);
  });
}
