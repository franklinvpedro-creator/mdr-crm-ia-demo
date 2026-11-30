/**
 * Playbook do processo de vendas (versão da liderança), modo treino e checklist
 * antes da call. Funções puras.
 * Autor: Pedro.
 */
import type { Etapa, Lead } from "../modelo";
import { REGUA } from "../config";
import { fatosEfetivos, ms } from "./motor";
import playbookJson from "../dados/playbook.json";
import treinoJson from "../dados/treino.json";
import { validar, type Achado, type Categoria, type Validacao } from "./scripts";
import { OBJECOES_CALL, PERGUNTAS_PREVENCAO } from "./objecoes-calls";

export type EtapaPlaybook = { etapa: Etapa; entrada: string; saida: string; sdr_faz: string[]; scripts: string[] };
export type Playbook = {
  titulo: string;
  versao: number;
  situacao: string;
  atualizado_em: string;
  regras: string[];
  bant: Record<"orcamento" | "decisor" | "necessidade" | "prazo", string>;
  quem_decide: string;
  etapas: EtapaPlaybook[];
};
export const PLAYBOOK = playbookJson as Playbook;
export const playbookInicial = () => structuredClone(PLAYBOOK);
export const etapaNoPlaybook = (p: Playbook, e: Etapa) => p.etapas.find((x) => x.etapa === e) || null;

/* ---------- Modo treino ---------- */
export type Turno = { lead: string; categoria: Categoria; objecao?: string; espera: string };
export type Treino = { id: string; titulo: string; lead: { nome: string; especialidade: string }; turnos: Turno[] };
export const TREINOS = treinoJson as Treino[];

const RE_CALL = /\b(call|conversa|reunião)\b/i;
const RE_VALORES = /(valor|valores|investimento|preço)/i;
const RE_ABERTA = /(o que|como|qual|quais|quando|por que|quem)\b[^?]*\?/i;
/** Avalia uma resposta da SDR no treino: as regras dos scripts mais o que a objeção pede. */
export function avaliarResposta(t: Turno, texto: string): Validacao {
  const v = validar({ corpo: texto, categoria: t.categoria, canal: "mensagem", titulo: "", tags: [] });
  const op: Achado[] = [...v.oportunidades],
    fo: Achado[] = [...v.fortes];
  if (t.objecao === "preço") {
    if (RE_VALORES.test(texto) && RE_CALL.test(texto)) fo.push({ regra: "valores_call", rotulo: "Deixou os valores para a call", trecho: texto.slice(0, 80) });
    else op.push({ regra: "valores_call", rotulo: "Diga que os valores aparecem na call", trecho: "", dica: "“Os valores a gente apresenta na call, com calma.”" });
  }
  if (t.objecao === "cônjuge ou sócio" && !v.fortes.some((f) => f.regra === "decisor"))
    op.push({ regra: "decisor", rotulo: "Convide quem decide junto para a call", trecho: "", dica: "“Que tal fazermos a call com seu marido?”" });
  if ((t.objecao === "vou pensar" || t.objecao === "tempo" || t.categoria === "qualificacao") && !RE_ABERTA.test(texto))
    op.push({ regra: "aberta", rotulo: "Acolha com uma pergunta aberta", trecho: "", dica: "“O que ainda falta ficar claro pra você?”" });
  if (RE_ABERTA.test(texto) && !fo.some((f) => f.regra === "dor_desejo")) fo.push({ regra: "aberta", rotulo: "Fez pergunta aberta", trecho: texto.match(RE_ABERTA)![0] });
  return { bloqueios: v.bloqueios, oportunidades: op, fortes: fo };
}
/** Checklist do fim do treino: pontos fortes e oportunidades, sem nota. */
export function resumoTreino(t: Treino, respostas: string[]) {
  const porTurno = t.turnos.map((tu, i) => ({ turno: i + 1, ...avaliarResposta(tu, respostas[i] || "") }));
  const junta = (k: keyof Validacao) => porTurno.flatMap((x) => x[k].map((a) => ({ ...a, turno: x.turno })));
  return { porTurno, bloqueios: junta("bloqueios"), oportunidades: junta("oportunidades"), fortes: junta("fortes") };
}

/* ---------- Checklist antes da call ---------- */
export type ItemCall = { id: string; rotulo: string; ok: boolean | null; detalhe: string };
const H = 3600000;
const RE_LEMBRETE = /(confirm|lembr|daqui a 1 hora|nossa call (é|de amanhã)|continua de pé)/i;
/**
 * Checklist da próxima call: BANT com 4 itens, decisores confirmados e os dois
 * lembretes (véspera e 1 h antes). `ok` null = ainda não é hora.
 */
export function checklistCall(l: Lead, agora: string = REGUA.agora) {
  const call = l.calls
    .filter((c) => c.status === "agendada" && ms(c.inicio) > ms(agora))
    .sort((a, b) => ms(a.inicio) - ms(b.inicio))[0];
  if (!call) return null;
  const f = fatosEfetivos(l);
  const bant = f ? Object.values(f.bant).filter((b) => b.status === "colhido").length : 0;
  const lembretes = l.eventos.filter(
    (e) => e.autor.papel === "sdr" && e.tipo === "mensagem" && ms(e.em) >= ms(call.criada_em) && (e.payload?.lembrete || RE_LEMBRETE.test(e.texto)),
  );
  const antes = (horas: number) => ms(call.inicio) - horas * H;
  const fez = (horas: number) => lembretes.some((e) => ms(e.em) >= antes(horas) - 12 * H);
  const vespera = ms(agora) >= antes(24) ? fez(24) : null;
  const umaHora = ms(agora) >= antes(1) ? lembretes.some((e) => ms(e.em) >= antes(1) - 0.5 * H) : null;
  const itens: ItemCall[] = [
    { id: "bant", rotulo: "BANT com 4 itens", ok: bant === 4, detalhe: `${bant} de 4 confirmados na conversa` },
    { id: "decisor", rotulo: "Decisores confirmados", ok: call.decisor_confirmado, detalhe: call.decisor_confirmado ? "Quem decide vai estar na call" : "Falta confirmar quem decide junto" },
    { id: "vespera", rotulo: "Lembrete na véspera", ok: vespera, detalhe: vespera === null ? "Ainda não é a véspera" : vespera ? "Enviado" : "Use o script de confirmação" },
    { id: "uma_hora", rotulo: "Lembrete 1 h antes", ok: umaHora, detalhe: umaHora === null ? "Ainda não é a hora" : umaHora ? "Enviado" : "Use o lembrete de 1 h" },
  ];
  // As 8 perguntas de prevenção da biblioteca de objeções, cada uma com as objeções que evita.
  const prevencao = PERGUNTAS_PREVENCAO.map((p) => ({
    pergunta: p.pergunta,
    evita: p.evita.map((id) => OBJECOES_CALL.find((o) => o.id === id)!.titulo),
  }));
  return { call, itens, faltando: itens.filter((i) => i.ok === false), prevencao };
}
/** Calls nas próximas 24 h com item faltando viram pendência do gestor. */
export function pendenciasAntesDaCall(leads: Lead[], agora: string = REGUA.agora) {
  return leads.flatMap((l) => {
    const c = checklistCall(l, agora);
    if (!c || ms(c.call.inicio) - ms(agora) > 24 * H || !c.faltando.length) return [];
    return [{ lead: l, tipo: "antes_call", texto: `Call em menos de 24 h. Falta: ${c.faltando.map((i) => i.rotulo.toLowerCase()).join(", ")}` }];
  });
}
