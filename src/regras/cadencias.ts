/**
 * Cadências: modelos com etapas (dia, canal, script, horário), escolha da
 * cadência de cada lead e edição (ordenar, incluir, excluir). Funções puras.
 * A régua (D1, D2, D3, D5, D7, D9, D11 e D14 em regua.json) continua como plano B.
 * Autor: Pedro.
 */
import type { Lead } from "../modelo";
import type { Canal, Script } from "./scripts";
import dados from "../dados/cadencias.json";
import { REGUA } from "../config";

export type EtapaCadencia = {
  id: string;
  dia: number;
  nome: string;
  canal: Canal;
  script_id: string | null;
  /** Horário sugerido para a SDR agir, "HH:MM". */
  horario: string;
};
export type ParaQuem = { tipo: "funil" | "etapa" | "origem" | "lista"; valor: string };
export type Cadencia = {
  id: string;
  nome: string;
  descricao?: string;
  /** A cadência que vale quando nenhuma outra regra pega o lead. */
  padrao?: boolean;
  para_quem: ParaQuem[];
  /** Primeiro contato, para quem ainda não foi contatado (Prospecção). */
  abertura?: { canal: Canal; script_id: string | null; horario: string };
  /** De onde a contagem começa: última mensagem do lead (padrão) ou o no-show. */
  gatilho?: "resposta" | "no_show";
  etapas: EtapaCadencia[];
};

export const CADENCIAS_INICIAIS = dados as Cadencia[];
export const cadenciasIniciais = () => structuredClone(CADENCIAS_INICIAIS);

/**
 * Cadências em uso. O App atualiza quando o gestor edita; regras que não
 * recebem a lista (followups, inbox) leem daqui.
 */
let ativas: Cadencia[] = CADENCIAS_INICIAIS;
export const definirCadencias = (cs: Cadencia[]) => {
  ativas = cs;
};
export const cadenciasAtivas = () => ativas;

const PRIORIDADE: Record<ParaQuem["tipo"], number> = { lista: 4, etapa: 3, origem: 2, funil: 1 };
const casa = (l: Lead, p: ParaQuem) =>
  p.tipo === "funil"
    ? l.funil === p.valor
    : p.tipo === "etapa"
      ? l.etapa === p.valor
      : p.tipo === "origem"
        ? l.origem === p.valor
        : (l as Lead & { lista?: string }).lista === p.valor;

/**
 * Cadência do lead: a escolhida pela SDR (evento com `cadencia_id`), depois a
 * regra mais específica (lista, etapa, origem, funil), depois a padrão.
 */
export function cadenciaDoLead(l: Lead, cs: Cadencia[] = ativas): Cadencia | null {
  const escolhida = [...l.eventos].reverse().find((e) => e.payload?.cadencia_id)?.payload?.cadencia_id;
  const porId = escolhida && cs.find((c) => c.id === escolhida);
  if (porId && porId.etapas.length) return porId;
  let melhor: { c: Cadencia; p: number } | null = null;
  for (const c of cs) {
    if (!c.etapas.length) continue;
    for (const p of c.para_quem)
      if (casa(l, p) && (!melhor || PRIORIDADE[p.tipo] > melhor.p)) melhor = { c, p: PRIORIDADE[p.tipo] };
  }
  if (melhor) return melhor.c;
  return cs.find((c) => c.padrao && c.etapas.length) || null;
}

/** Etapas em ordem de dia. */
export const etapasOrdenadas = (c: Cadencia) => [...c.etapas].sort((a, b) => a.dia - b.dia);

/* ---------- Edição ---------- */
/**
 * Move a etapa `de` para a posição `para`. Os dias ficam nos lugares, em ordem:
 * a sequência é o que se arrasta; o dia de cada posição continua crescente.
 */
export function moverEtapa(c: Cadencia, de: number, para: number): Cadencia {
  if (de === para || de < 0 || para < 0 || de >= c.etapas.length || para >= c.etapas.length) return c;
  const dias = c.etapas.map((e) => e.dia).sort((a, b) => a - b);
  const lista = [...c.etapas];
  const [item] = lista.splice(de, 1);
  lista.splice(para, 0, item);
  return { ...c, etapas: lista.map((e, i) => ({ ...e, dia: dias[i] })) };
}
/** Muda campos de uma etapa. Ao mudar o dia, a lista volta para a ordem dos dias. */
export function editarEtapa(c: Cadencia, id: string, mud: Partial<Omit<EtapaCadencia, "id">>): Cadencia {
  const etapas = c.etapas.map((e) => (e.id === id ? { ...e, ...mud } : e));
  return { ...c, etapas: mud.dia !== undefined ? etapas.sort((a, b) => a.dia - b.dia) : etapas };
}
let seq = 0;
export function adicionarEtapa(c: Cadencia): Cadencia {
  const ultimo = c.etapas.reduce((m, e) => Math.max(m, e.dia), -1);
  const dia = Math.min(30, ultimo + (ultimo < 0 ? 1 : 3));
  return {
    ...c,
    etapas: [
      ...c.etapas,
      { id: `${c.id}-e${Date.now().toString(36)}${(++seq).toString(36)}`, dia, nome: `Follow-up D${dia}`, canal: "mensagem", script_id: null, horario: "10:00" },
    ],
  };
}
export const excluirEtapa = (c: Cadencia, id: string): Cadencia => ({ ...c, etapas: c.etapas.filter((e) => e.id !== id) });

/** Avisos do editor: script que não está aprovado, dia repetido, cadência vazia. */
export function avisosCadencia(c: Cadencia, scripts: Script[]): { etapa?: string; texto: string }[] {
  const out: { etapa?: string; texto: string }[] = [];
  if (!c.etapas.length) out.push({ texto: "Sem etapas. Os leads desta cadência voltam para a régua padrão." });
  const vistos = new Set<number>();
  for (const e of c.etapas) {
    const s = e.script_id ? scripts.find((x) => x.id === e.script_id) : null;
    if (!e.script_id) out.push({ etapa: e.id, texto: `D${e.dia}: sem script vinculado.` });
    else if (!s) out.push({ etapa: e.id, texto: `D${e.dia}: script não encontrado.` });
    else if (s.status !== "aprovado")
      out.push({ etapa: e.id, texto: `D${e.dia}: “${s.titulo}” está ${s.status === "arquivado" ? "arquivado" : "sem aprovação"}. Só scripts aprovados chegam à SDR.` });
    if (vistos.has(e.dia)) out.push({ etapa: e.id, texto: `D${e.dia} aparece duas vezes.` });
    vistos.add(e.dia);
  }
  return out;
}
/**
 * Avisos da regra de troca de SDR (reunião de 13/11): cadência curta não chega
 * aos 8 follow-ups, e intervalo de 7 dias ou mais troca a SDR antes da etapa.
 */
export function avisosTroca(c: Cadencia): { texto: string }[] {
  const out: { texto: string }[] = [];
  const troca = REGUA.troca;
  if (troca && c.etapas.length && c.gatilho !== "no_show") {
    if (c.etapas.length < troca.followupsSemResposta)
      out.push({ texto: `Tem ${c.etapas.length} ${c.etapas.length === 1 ? "etapa" : "etapas"}. A troca de SDR por ${troca.followupsSemResposta} follow-ups sem resposta não acontece nesta cadência; vale só a regra dos ${troca.diasSemContato} dias sem chamar.` });
    const dias = [...c.etapas.map((e) => e.dia)].sort((a, b) => a - b);
    for (let i = 1; i < dias.length; i++)
      if (dias[i] - dias[i - 1] >= troca.diasSemContato)
        out.push({ texto: `De D${dias[i - 1]} a D${dias[i]} passam ${dias[i] - dias[i - 1]} dias. Com ${troca.diasSemContato} dias sem chamar, a SDR é trocada antes dessa etapa.` });
  }
  return out;
}
/** Script que a etapa usa, só se estiver aprovado. */
export function scriptDaEtapaCadencia(e: { script_id: string | null }, scripts: Script[]) {
  const s = e.script_id ? scripts.find((x) => x.id === e.script_id) : null;
  return s && s.status === "aprovado" ? s : null;
}
