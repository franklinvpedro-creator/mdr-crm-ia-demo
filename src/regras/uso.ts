/**
 * Uso dos scripts na conversa: qual mensagem da SDR usou qual script e versão,
 * aderência ao roteiro e métricas por script e por versão, com amostra mínima.
 * Funções puras.
 * Autor: Pedro.
 */
import type { Evento, Lead } from "../modelo";
import { REGUA } from "../config";
import { fatosEfetivos, ms } from "./motor";
import { mediana } from "./metricas";
import usoJson from "../dados/uso-scripts.json";
import { aprovados, tiposObjecao, type Script } from "./scripts";

export type Aderencia = "seguiu" | "adaptou" | "pulou";
export type Uso = {
  evento_id: string;
  lead_id: string;
  script_id: string;
  versao: number;
  editado: boolean;
  aderencia?: Aderencia;
  observacao?: string;
};
export const USOS_BASE = usoJson as Uso[];
const porEvento = new Map(USOS_BASE.map((u) => [u.evento_id, u]));
export const AMOSTRA_MINIMA = 20;

/** Uso de script de uma mensagem: o registrado agora (payload) ou o da base de exemplo. */
export function usoDaMensagem(e: Evento): Uso | null {
  if (e.autor.papel !== "sdr" || !["mensagem", "audio"].includes(e.tipo)) return null;
  const p = e.payload || {};
  if (p.script_id)
    return { evento_id: e.id, lead_id: e.lead_id, script_id: p.script_id, versao: Number(p.versao) || 1, editado: !!p.editado };
  return porEvento.get(e.id) || null;
}
export type UsoComEvento = Uso & { em: string; lead: Lead };
export function usos(leads: Lead[]): UsoComEvento[] {
  const out: UsoComEvento[] = [];
  for (const l of leads)
    for (const e of l.eventos) {
      const u = usoDaMensagem(e);
      if (u) out.push({ ...u, em: e.em, lead: l });
    }
  return out;
}

export type Metricas = {
  usos: number;
  resposta24: number | null;
  agendamento7: number | null;
  editadas: number | null;
  medianaMin: number | null;
  /** Denominadores: só entram usos com a janela já fechada (24 h, 7 dias). */
  baseResposta: number;
  baseAgenda: number;
  pequena: boolean;
};
const pct = (n: number, d: number) => (d >= AMOSTRA_MINIMA ? (100 * n) / d : null);
/**
 * Métricas de um conjunto de usos. Percentual só com pelo menos 20 na base;
 * abaixo disso, a interface mostra "amostra pequena".
 */
export function metricas(us: UsoComEvento[], agora: string = REGUA.agora): Metricas {
  const H = 3600000;
  let resp = 0,
    baseR = 0,
    ag = 0,
    baseA = 0;
  const tempos: number[] = [];
  for (const u of us) {
    const t = ms(u.em);
    const resposta = u.lead.eventos.find((e) => e.autor.papel === "lead" && e.direcao === "entrada" && ms(e.em) > t);
    const minutos = resposta ? (ms(resposta.em) - t) / 60000 : null;
    if (minutos !== null && minutos <= 24 * 60) {
      resp++;
      baseR++;
      tempos.push(minutos);
    } else if (ms(agora) - t >= 24 * H) baseR++;
    const agenda = u.lead.eventos.find((e) => e.tipo === "agenda" && ms(e.em) >= t);
    if (agenda && ms(agenda.em) - t <= 7 * 24 * H) {
      ag++;
      baseA++;
    } else if (ms(agora) - t >= 7 * 24 * H) baseA++;
  }
  const editadas = us.filter((u) => u.editado).length;
  return {
    usos: us.length,
    resposta24: pct(resp, baseR),
    agendamento7: pct(ag, baseA),
    editadas: pct(editadas, us.length),
    medianaMin: tempos.length >= AMOSTRA_MINIMA ? mediana(tempos) : null,
    baseResposta: baseR,
    baseAgenda: baseA,
    pequena: us.length < AMOSTRA_MINIMA,
  };
}
export type LinhaDesempenho = { script: Script; versao: number | null; m: Metricas };
/** Tabela por script (todas as versões) e, quando há mais de uma, por versão. */
export function desempenho(leads: Lead[], scripts: Script[], agora: string = REGUA.agora): LinhaDesempenho[] {
  const todos = usos(leads);
  const out: LinhaDesempenho[] = [];
  for (const s of scripts) {
    const meus = todos.filter((u) => u.script_id === s.id);
    if (!meus.length) continue;
    out.push({ script: s, versao: null, m: metricas(meus, agora) });
    const versoes = [...new Set(meus.map((u) => u.versao))].sort();
    if (versoes.length > 1)
      for (const v of versoes) out.push({ script: s, versao: v, m: metricas(meus.filter((u) => u.versao === v), agora) });
  }
  return out.sort((a, b) => b.m.usos - a.m.usos);
}
export function resumoPorScript(leads: Lead[], scripts: Script[]) {
  const mapa = new Map<string, { usos: number; resposta: number | null }>();
  for (const l of desempenho(leads, scripts)) if (l.versao === null) mapa.set(l.script.id, { usos: l.m.usos, resposta: l.m.resposta24 });
  return mapa;
}
/** Comparação lado a lado. Sempre indicativa: a amostra é de demonstração. */
export function comparar(a: { rotulo: string; us: UsoComEvento[] }, b: { rotulo: string; us: UsoComEvento[] }, agora: string = REGUA.agora) {
  return {
    a: { rotulo: a.rotulo, m: metricas(a.us, agora) },
    b: { rotulo: b.rotulo, m: metricas(b.us, agora) },
    aviso: "Indicativo, não conclusivo.",
  };
}

/* ---------- Aderência ---------- */
/** Resumo da conversa para o checklist: "Seguiu o roteiro" em forte ou oportunidade. */
export function aderenciaConversa(l: Lead) {
  const us = l.eventos.map((e) => ({ e, u: usoDaMensagem(e) })).filter((x) => x.u?.aderencia);
  if (!us.length) return null;
  const pulou = us.filter((x) => x.u!.aderencia === "pulou");
  return {
    resultado: pulou.length ? ("oportunidade" as const) : ("forte" as const),
    observacao: pulou.length ? pulou[0].u!.observacao || "Pulou um passo do roteiro." : us[0].u!.observacao || "Seguiu o roteiro da etapa.",
    evento_id: (pulou[0] || us[0]).e.id,
    total: us.length,
    pulou: pulou.length,
  };
}
export const ROTULO_ADERENCIA: Record<Aderencia, string> = {
  seguiu: "Seguiu o roteiro",
  adaptou: "Adaptou o roteiro",
  pulou: "Pulou um passo",
};

/* ---------- Relatório ---------- */
/** Objeções que aparecem nas conversas e ainda não têm resposta aprovada. */
export function objecoesSemResposta(leads: Lead[], scripts: Script[]) {
  const ok = new Set(aprovados(scripts).filter((s) => s.categoria === "objecao").map((s) => s.objecao));
  const cont = new Map<string, number>();
  for (const l of leads)
    for (const o of fatosEfetivos(l)?.objecoes || []) {
      for (const t of tiposObjecao(`${o.tipo} ${o.texto}`))
        if (!ok.has(t)) cont.set(t, (cont.get(t) || 0) + 1);
    }
  return [...cont.entries()].map(([tipo, n]) => ({ tipo, n })).sort((a, b) => b.n - a.n);
}
