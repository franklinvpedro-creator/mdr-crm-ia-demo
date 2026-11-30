/**
 * Discador da SDR (reunião de 13/11, item 18): liga em sequência para as
 * ligações devidas hoje na cadência e para a base antiga, sem a SDR discar
 * número por número. Quem não atende ou cai na caixa postal é registrado
 * sozinho; quem atende para o discador e abre a ficha da ligação, e a SDR
 * marca a call na agenda do CRM.
 *
 * Regras (proposta para validar):
 * - só os leads da SDR que está discando;
 * - uma ligação por lead por dia;
 * - nunca para quem pediu para parar nem para quem já tem call marcada;
 * - base antiga só com permissão de contato (opt-in);
 * - nada na janela de silêncio da régua.
 *
 * Na demo nada é discado: o desfecho de cada chamada vem de
 * src/dados/discador-demo.json. Funções puras.
 * Autor: Pedro.
 */
import type { Lead, Regua } from "../modelo";
import { REGUA } from "../config";
import { fatosEfetivos, ms } from "./motor";
import { aprovados, contextoDoLead, preencher, respostaParaObjecao, type Script } from "./scripts";
import type { Cadencia } from "./cadencias";
import { emSilencio, filaDoDia, mesmoDia } from "./prospeccao";
import { NOME_SEGMENTO, segmentoDo, type Segmento } from "./reativacao";
import { atendeu, type ResultadoLigacao } from "./ligacoes";
import { ROTULOS_FORMULARIO, nomeAtendimento } from "./qualificacao";
import { provaSugerida } from "./provas";
import { doLead, espera, quemDecide } from "./inbox";
import { horariosLivres } from "./agenda-crm";
import demo from "../dados/discador-demo.json";

export type ListaDiscador = "cadencia" | "base";
export const NOME_LISTA: Record<ListaDiscador, string> = { cadencia: "Cadência de hoje", base: "Base antiga" };
export type FiltroDiscador = "todas" | ListaDiscador;

export type ItemDiscador = {
  lead: Lead;
  lista: ListaDiscador;
  /** Por que está na fila: passo da cadência ou segmento da base. */
  motivo: string;
  /** Dia da cadência (conta como o follow-up feito); null na base. */
  dia: number | null;
  script_id: string | null;
};
export type MotivoFora = "parar" | "call_marcada" | "ligou_hoje" | "sem_permissao";
export const NOME_FORA: Record<MotivoFora, string> = {
  parar: "Pediu para parar",
  call_marcada: "Já tem call marcada",
  ligou_hoje: "Já recebeu ligação hoje",
  sem_permissao: "Sem permissão de contato",
};
export type ForaDaFila = { lead: Lead; lista: ListaDiscador; motivo: MotivoFora };
export type FilaDiscador = { itens: ItemDiscador[]; fora: ForaDaFila[]; silencio: boolean };

/** Mais quente primeiro: teve call, já respondeu, perdeu com motivo, nunca respondeu. */
const ORDEM_BASE: Segmento[] = ["no_show", "follow_up_parado", "perdido", "sem_resposta"];

/** A SDR já ligou para o lead hoje (qualquer resultado). */
export const ligouHoje = (l: Lead, agora: string = REGUA.agora) =>
  l.eventos.some((e) => e.tipo === "ligacao" && e.direcao === "saida" && ms(e.em) <= ms(agora) && mesmoDia(e.em, agora));

/** Motivo para o lead ficar fora da fila agora; null quando pode ligar. */
export function motivoFora(l: Lead, lista: ListaDiscador, agora: string = REGUA.agora): MotivoFora | null {
  if (l.nao_contatar) return "parar";
  if (l.calls.some((c) => c.status === "agendada")) return "call_marcada";
  if (ligouHoje(l, agora)) return "ligou_hoje";
  if (lista === "base" && !l.opt_in) return "sem_permissao";
  return null;
}

/**
 * Fila do discador de uma SDR: primeiro as ligações devidas hoje na cadência,
 * na ordem da fila do dia; depois a base antiga (no-show, follow-up parado,
 * perdido com motivo e sem resposta), do contato mais recente para o mais antigo.
 */
export function filaDoDiscador(
  leads: Lead[],
  scripts: Script[],
  sdrId: string,
  agora: string = REGUA.agora,
  r: Regua = REGUA,
  cadencias?: Cadencia[],
): FilaDiscador {
  const itens: ItemDiscador[] = [];
  const fora: ForaDaFila[] = [];
  const vistos = new Set<string>();
  for (const x of filaDoDia(leads, scripts, agora, r, cadencias)) {
    if (x.lead.sdr_id !== sdrId || x.canal !== "ligacao" || x.feito) continue;
    vistos.add(x.lead.id);
    const m = motivoFora(x.lead, "cadencia", agora);
    if (m) fora.push({ lead: x.lead, lista: "cadencia", motivo: m });
    else itens.push({ lead: x.lead, lista: "cadencia", motivo: x.nome, dia: x.dia, script_id: x.script_id });
  }
  const base = leads
    .filter((l) => l.sdr_id === sdrId && !vistos.has(l.id))
    .map((l) => ({ l, s: segmentoDo(l, agora) }))
    .filter((x): x is { l: Lead; s: Segmento } => !!x.s)
    .sort(
      (a, b) =>
        ORDEM_BASE.indexOf(a.s) - ORDEM_BASE.indexOf(b.s) ||
        ms(b.l.ultimo_contato || b.l.created_at) - ms(a.l.ultimo_contato || a.l.created_at),
    );
  for (const { l, s } of base) {
    vistos.add(l.id);
    const m = motivoFora(l, "base", agora);
    if (m) fora.push({ lead: l, lista: "base", motivo: m });
    else itens.push({ lead: l, lista: "base", motivo: `Base antiga: ${NOME_SEGMENTO[s].toLowerCase()}`, dia: null, script_id: null });
  }
  // Quem pediu para parar nunca entra; aparece só na contagem.
  for (const l of leads) if (l.sdr_id === sdrId && l.nao_contatar && !vistos.has(l.id)) fora.push({ lead: l, lista: "base", motivo: "parar" });
  return { itens, fora, silencio: emSilencio(agora, r) };
}
export const filtrarFila = (f: FilaDiscador, filtro: FiltroDiscador) =>
  filtro === "todas" ? f.itens : f.itens.filter((i) => i.lista === filtro);

/* ---------- Desfecho simulado (demo) ---------- */
export type Desfecho = "atendeu" | "nao_atendeu" | "caixa_postal";
const DEMO = demo as { atendem: Record<string, number>; caixaPostal: string[]; toqueMs: number };
/** Quanto tempo a chamada toca na demo antes do desfecho. */
export const TOQUE_MS = DEMO.toqueMs;
export function desfechoSimulado(leadId: string): Desfecho {
  if (leadId in DEMO.atendem) return "atendeu";
  if (DEMO.caixaPostal.includes(leadId)) return "caixa_postal";
  return "nao_atendeu";
}
/** Duração sugerida (minutos) de quem atende; a SDR corrige. */
export const duracaoSugerida = (leadId: string) => DEMO.atendem[leadId] ?? 5;

/* ---------- Sessão ---------- */
export type PosicaoFila = { lead_id: string; lista: ListaDiscador; motivo: string; dia: number | null; script_id: string | null };
export type Chamada = {
  lead_id: string;
  desfecho: Desfecho | "pulado";
  /** Resultado registrado. Na atendida, só depois que a SDR salva. */
  resultado?: ResultadoLigacao;
  /** Por que pulou: o lead mudou depois de entrar na fila. */
  motivo?: MotivoFora;
};
export type EstadoDiscador = "discando" | "em_ligacao" | "pausado" | "fim";
export type SessaoDiscador = {
  sdr: string;
  filtro: FiltroDiscador;
  estado: EstadoDiscador;
  fila: PosicaoFila[];
  /** Índice da chamada atual (ou da próxima). */
  pos: number;
  chamadas: Chamada[];
};

export function novaSessao(f: FilaDiscador, sdr: string, filtro: FiltroDiscador = "todas"): SessaoDiscador {
  if (f.silencio) throw new Error("Janela de silêncio: o discador não liga entre 21h e 8h nem no domingo.");
  const itens = filtrarFila(f, filtro);
  if (!itens.length) throw new Error("Nenhuma ligação na fila.");
  return {
    sdr,
    filtro,
    estado: "discando",
    fila: itens.map((i) => ({ lead_id: i.lead.id, lista: i.lista, motivo: i.motivo, dia: i.dia, script_id: i.script_id })),
    pos: 0,
    chamadas: [],
  };
}
export const chamadaAtual = (s: SessaoDiscador): PosicaoFila | null => s.fila[s.pos] || null;
const avancar = (s: SessaoDiscador, chamadas: Chamada[], seguir = true): SessaoDiscador => {
  const pos = s.pos + 1;
  return { ...s, chamadas, pos, estado: pos >= s.fila.length ? "fim" : seguir ? "discando" : "pausado" };
};
/** Fim do toque da chamada atual: quem não atende vai para a próxima; quem atende para o discador. */
export function tocar(s: SessaoDiscador, desfecho: Desfecho | "pulado", motivo?: MotivoFora): SessaoDiscador {
  const atual = chamadaAtual(s);
  if (s.estado !== "discando" || !atual) return s;
  const c: Chamada = { lead_id: atual.lead_id, desfecho };
  if (desfecho === "nao_atendeu" || desfecho === "caixa_postal") c.resultado = desfecho;
  if (desfecho === "pulado" && motivo) c.motivo = motivo;
  const chamadas = [...s.chamadas, c];
  if (desfecho === "atendeu") return { ...s, chamadas, estado: "em_ligacao" };
  return avancar(s, chamadas);
}
/**
 * A SDR salvou o resultado da ligação atendida. Agendou: o discador espera a
 * call ser marcada (a SDR continua depois). Os outros resultados seguem a fila.
 */
export function concluirAtendida(s: SessaoDiscador, resultado: ResultadoLigacao): SessaoDiscador {
  if (s.estado !== "em_ligacao") return s;
  if (!atendeu(resultado)) throw new Error("Quem atendeu fica com agendou, conversou ou sem interesse.");
  const chamadas = s.chamadas.map((c, i) => (i === s.chamadas.length - 1 ? { ...c, resultado } : c));
  return avancar(s, chamadas, resultado !== "agendou");
}
export const pausar = (s: SessaoDiscador): SessaoDiscador => (s.estado === "discando" ? { ...s, estado: "pausado" } : s);
export const continuar = (s: SessaoDiscador): SessaoDiscador =>
  s.estado === "pausado" ? { ...s, estado: s.pos >= s.fila.length ? "fim" : "discando" } : s;
/** Encerrar com alguém na linha exige salvar o resultado antes. */
export const encerrar = (s: SessaoDiscador): SessaoDiscador => (s.estado === "em_ligacao" ? s : { ...s, estado: "fim" });

export function resumoSessao(s: SessaoDiscador) {
  const n = (f: (c: Chamada) => boolean) => s.chamadas.filter(f).length;
  return {
    discadas: n((c) => c.desfecho !== "pulado"),
    atendidas: n((c) => c.desfecho === "atendeu"),
    naoAtendeu: n((c) => c.desfecho === "nao_atendeu"),
    caixaPostal: n((c) => c.desfecho === "caixa_postal"),
    puladas: n((c) => c.desfecho === "pulado"),
    agendou: n((c) => c.resultado === "agendou"),
    restantes: Math.max(0, s.fila.length - s.pos - (s.estado === "em_ligacao" ? 1 : 0)),
  };
}

/** Payload do evento de ligação feito pelo discador. Na cadência, conta como o passo do dia. */
export function payloadDaLigacao(p: PosicaoFila, resultado: ResultadoLigacao, minutos = 0): Record<string, any> {
  const at = atendeu(resultado);
  return {
    atendida: at,
    duracao: at ? Math.max(1, Math.round(minutos * 60)) : 0,
    resultado,
    discador: true,
    lista: p.lista,
    ...(p.lista === "cadencia" ? { fila: true } : {}),
    ...(p.dia !== null ? { followup_dia: p.dia } : {}),
  };
}
export const textoAutomatico = (d: "nao_atendeu" | "caixa_postal") =>
  d === "caixa_postal" ? "Discador: caiu na caixa postal." : "Discador: não atendeu.";

/* ---------- Números do dia ---------- */
export const ligacoesDeHoje = (leads: Lead[], agora: string = REGUA.agora) =>
  leads
    .flatMap((l) => l.eventos.filter((e) => e.tipo === "ligacao" && e.direcao === "saida" && ms(e.em) <= ms(agora) && mesmoDia(e.em, agora)).map((e) => ({ lead: l, e })))
    .sort((a, b) => ms(b.e.em) - ms(a.e.em));
/** Ligações de hoje de uma SDR: total, atendidas, calls marcadas e quantas vieram do discador. */
export function hojeDaSdr(leads: Lead[], sdrId: string, agora: string = REGUA.agora) {
  const minhas = ligacoesDeHoje(leads, agora).filter((x) => x.e.autor.id === sdrId);
  return {
    ligacoes: minhas.length,
    atendidas: minhas.filter((x) => x.e.atendida).length,
    agendou: minhas.filter((x) => x.e.payload?.resultado === "agendou").length,
    discador: minhas.filter((x) => x.e.payload?.discador).length,
  };
}

/* ---------- Ficha de quem atendeu ---------- */
export const NOME_BANT = { orcamento: "Orçamento", decisor: "Quem decide", necessidade: "Necessidade", prazo: "Prazo" } as const;
export const NOME_STATUS_BANT = { colhido: "Colhido", parcial: "Parcial", nao_colhido: "Falta" } as const;
const CAMPOS_FORM = ["atendimento", "semana", "dificuldade", "desejo", "faturamento", "prazo"] as const;
/**
 * O que a SDR precisa na tela quando o lead atende: o que ele já contou, o
 * que falta do BANT, objeções e quem decide, a prova da especialidade, o
 * roteiro aprovado da ligação e os horários livres do closer para marcar a call.
 */
export function fichaDaLigacao(l: Lead, leads: Lead[], scripts: Script[], agora: string = REGUA.agora) {
  const f = fatosEfetivos(l);
  const form = l.formulario;
  const bant = (Object.keys(NOME_BANT) as (keyof typeof NOME_BANT)[]).map((k) => ({
    id: k,
    nome: NOME_BANT[k],
    status: f?.bant[k].status || ("nao_colhido" as const),
    resumo: f?.bant[k].resumo || "",
  }));
  const ultima = l.eventos.filter(doLead).at(-1) || null;
  const deLigacao = aprovados(scripts).filter((s) => s.canal === "ligacao");
  const roteiro = deLigacao.find((s) => (s.etapas || []).includes(l.etapa)) || deLigacao[0] || null;
  return {
    dor: f?.dor.texto || "",
    desejo: f?.desejo.texto && f.desejo.texto !== f.dor.texto ? f.desejo.texto : "",
    respostas: form
      ? CAMPOS_FORM.filter((k) => form[k]).map((k) => ({ rotulo: ROTULOS_FORMULARIO[k], valor: k === "atendimento" ? nomeAtendimento(form[k]) : String(form[k]) }))
      : [],
    bant,
    /** O que perguntar na ligação. */
    faltam: bant.filter((b) => b.status !== "colhido").map((b) => b.nome.toLowerCase()),
    objecoes: (f?.objecoes || []).map((o) => ({ texto: o.texto, tratada: o.tratada })),
    /** Resposta aprovada para a objeção ainda não tratada. */
    resposta: respostaParaObjecao(scripts, l),
    decisor: quemDecide(l)?.neutro || null,
    /** O BANT já tem quem decide (decide sozinho ou já confirmou). */
    decisorColhido: f?.bant.decisor.status === "colhido",
    prova: provaSugerida(l),
    roteiro: roteiro
      ? { script: roteiro, linhas: preencher(roteiro.corpo, contextoDoLead(l, agora)).texto.split(/\n+/).map((t) => t.trim()).filter(Boolean) }
      : null,
    ultima: ultima ? { em: ultima.em, texto: ultima.texto } : null,
    /** Minutos que a última mensagem dele espera resposta; null sem espera. */
    esperaMin: espera(l, agora),
    proximo: f?.proximo_passo?.acao || "",
    horarios: horariosLivres(leads, agora, 3),
    ligacoesAntes: l.eventos.filter((e) => e.tipo === "ligacao").length,
  };
}
