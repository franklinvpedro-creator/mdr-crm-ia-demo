/**
 * Base parada: segmentos para reabrir conversa, disparo simulado pelo WhatsApp
 * oficial (só com opt-in e template aprovado, 1 por dia, fora do silêncio),
 * reabertura personalizada com o que o lead já disse e clique no e-mail que
 * vira tarefa da SDR. Funções puras; nada é enviado.
 * Autor: Pedro.
 */
import type { Lead } from "../modelo";
import { EQUIPE, REGUA } from "../config";
import { fatosEfetivos, horas, ms } from "./motor";
import { parado } from "./metricas";
import { emSilencio, mesmoDia } from "./prospeccao";
import { tiposObjecao } from "./scripts";
import templatesJson from "../dados/templates-whatsapp.json";
import brevoJson from "../dados/brevo.json";

export type Segmento = "no_show" | "perdido" | "sem_resposta" | "follow_up_parado";
export const NOME_SEGMENTO: Record<Segmento, string> = {
  no_show: "No-show",
  perdido: "Perdido com motivo",
  sem_resposta: "Sem resposta",
  follow_up_parado: "Follow-up parado",
};
export type Template = { id: string; nome: string; segmento: Segmento; status: "aprovado" | "em análise" | "reprovado"; texto: string };
export const TEMPLATES = templatesJson as Template[];
export type Clique = { id: string; lead_id: string; campanha: string; em: string };
export const CLIQUES = brevoJson as Clique[];

/**
 * Um segmento por lead, nesta ordem. Lead novo fica fora (é o alerta de
 * 5 minutos) e lead com call marcada também (é a agenda).
 */
export function segmentoDo(l: Lead, agora: string = REGUA.agora): Segmento | null {
  if (l.nao_contatar) return null;
  if (l.calls.some((c) => c.status === "agendada")) return null;
  if (l.etapa === "no-show") return "no_show";
  if (l.etapa === "perdido" && l.motivo_perda) return "perdido";
  if (l.etapa === "banco") return "sem_resposta";
  if (l.primeiro_contato && !l.primeira_resposta && horas(l.ultimo_contato || l.primeiro_contato, agora) > 72) return "sem_resposta";
  if (l.primeira_resposta && ["respondido", "qualificacao", "call_feita"].includes(l.etapa) && parado(l, { ...REGUA, agora })) return "follow_up_parado";
  return null;
}
export function segmentos(leads: Lead[], agora: string = REGUA.agora) {
  const out: Record<Segmento, Lead[]> = { no_show: [], perdido: [], sem_resposta: [], follow_up_parado: [] };
  for (const l of leads) {
    const s = segmentoDo(l, agora);
    if (s) out[s].push(l);
  }
  return out;
}

/** Reabertura com o que o lead já disse: dor, objeção, quem decide e prazo. Sem pretexto falso. */
export function reaberturaPersonalizada(l: Lead): string {
  const nome = l.nome.split(" ")[0];
  const f = fatosEfetivos(l);
  const sdr = EQUIPE.find((p) => p.id === l.sdr_id)?.nome.split(" ")[0];
  const partes = [sdr ? `E aí, ${nome}, beleza? Aqui é a ${sdr}, do MDR.` : `E aí, ${nome}, beleza? Aqui é do MDR.`];
  const dor = f?.dor.texto || l.formulario?.semana;
  if (dor) partes.push(`Da última vez você comentou: “${dor.replace(/[.!]+$/, "")}”.`);
  const objecao = (f?.objecoes || []).flatMap((o) => tiposObjecao(`${o.tipo} ${o.texto}`))[0];
  if (objecao === "preço") partes.push("Os valores e as formas de pagamento a gente vê com calma na conversa.");
  else if (objecao === "cônjuge ou sócio" || objecao === "vou pensar") partes.push("Se ajudar, a gente conversa junto com quem decide com você.");
  else if (objecao === "tempo") partes.push("Sei que a agenda é apertada; a conversa é curta.");
  const decisor = (f?.decisores || []).find((d) => d.vai_estar_na_call !== "sim" && !/pr[oó]prio|lead/i.test(d.papel));
  if (decisor && !objecao) partes.push("Se fizer sentido, a gente marca junto com quem decide com você.");
  const prazo = l.formulario?.prazo;
  if (prazo && prazo !== "Agora") partes.push(`Você tinha falado em começar ${prazo.toLowerCase()}.`);
  partes.push("Faz sentido retomar?");
  return partes.join(" ");
}

export type LinhaDisparo = {
  lead: Lead;
  segmento: Segmento;
  template: Template | null;
  situacao: "pronto (simulação)" | "sem opt-in" | "template não aprovado" | "já recebeu hoje" | "janela de silêncio";
  texto: string;
};
/**
 * Plano de disparo de um segmento. Só com opt-in e template aprovado; no
 * máximo 1 mensagem por dia por lead; nada na janela de silêncio.
 */
export function planejarDisparo(
  leads: Lead[],
  segmento: Segmento,
  enviados: { lead_id: string; em: string }[] = [],
  agora: string = REGUA.agora,
  templates: Template[] = TEMPLATES,
): LinhaDisparo[] {
  const t = templates.find((x) => x.segmento === segmento) || null;
  const silencio = emSilencio(agora);
  return segmentos(leads, agora)[segmento].map((l) => {
    const texto = t ? t.texto.replace("{{1}}", l.nome.split(" ")[0]).replace("{{2}}", EQUIPE.find((p) => p.id === l.sdr_id)?.nome.split(" ")[0] || "SDR") : "";
    const situacao: LinhaDisparo["situacao"] = !l.opt_in
      ? "sem opt-in"
      : !t || t.status !== "aprovado"
        ? "template não aprovado"
        : enviados.some((e) => e.lead_id === l.id && mesmoDia(e.em, agora))
          ? "já recebeu hoje"
          : silencio
            ? "janela de silêncio"
            : "pronto (simulação)";
    return { lead: l, segmento, template: t, situacao, texto };
  });
}

export type TarefaClique = { id: string; lead: Lead; sdr: string; campanha: string; em: string; mensagem: string };
/**
 * Clique no e-mail vira tarefa na fila da SDR, com a mensagem pronta. Uma por
 * lead e campanha, mesmo com vários cliques, e nunca de novo se já existe.
 */
export function tarefasDeClique(leads: Lead[], cliques: Clique[] = CLIQUES, existentes: Set<string> = new Set()): TarefaClique[] {
  const out: TarefaClique[] = [];
  for (const c of [...cliques].sort((a, b) => ms(a.em) - ms(b.em))) {
    const l = leads.find((x) => x.id === c.lead_id);
    if (!l || l.nao_contatar) continue;
    const id = `tarefa-${l.id}-${c.campanha.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
    if (existentes.has(id) || out.some((t) => t.id === id)) continue;
    out.push({
      id,
      lead: l,
      sdr: EQUIPE.find((s) => s.id === l.sdr_id)?.nome || "SDR",
      campanha: c.campanha,
      em: c.em,
      mensagem: reaberturaPersonalizada(l),
    });
  }
  return out;
}
