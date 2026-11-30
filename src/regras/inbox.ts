/**
 * Regras da tela Conversas: espera, prioridade, contexto, próximo passo,
 * respostas sugeridas, checklist e evidências. Funções puras, sem rede.
 * Autor: Pedro.
 */
import type { Etapa, Evento, Lead } from "../modelo";
import { ETAPAS, MOTIVOS, QUALIDADE, REGUA, nomeEtapa } from "../config";
import { fatosEfetivos, horas, ms } from "./motor";
import { followups, parado, semContatoSdr } from "./metricas";
import { quente } from "./prospeccao";
import { rascunhoPrimeiroContato } from "./resposta5min";
import { sugerirReagendar } from "./agenda";
import { pedidosDeIndicacao } from "./indicacao";

const FUSO = "America/Fortaleza";
export const SAIDAS_ETAPAS: Etapa[] = [
  "no-show",
  "perdido",
  "desqualificado",
  "agora_nao",
  "banco",
  "nao_contatar",
];

/** Mensagem ou áudio enviado pelo lead. */
export const doLead = (e: Evento) =>
  e.autor.papel === "lead" &&
  e.direcao === "entrada" &&
  ["mensagem", "audio"].includes(e.tipo);

/** Contato real da SDR com o lead: mensagem, áudio ou ligação. */
export const contatoSdr = (e: Evento) =>
  e.autor.papel === "sdr" &&
  e.direcao === "saida" &&
  ["mensagem", "audio", "ligacao"].includes(e.tipo);

/** Ação da SDR no CRM que também conta como "tratou a mensagem". */
const ACOES_SDR = [
  "agenda",
  "aceitar_sugestao",
  "rejeitar_sugestao",
  "mover_sdr",
  "marcar_call",
  "pagamento",
  "requalificacao",
  "resumo_ligacao",
];
const tratou = (e: Evento) =>
  contatoSdr(e) || (e.autor.papel === "sdr" && ACOES_SDR.includes(e.tipo));
/** Etapas em que a conversa está encerrada ou em pausa. */
const FECHADAS: Etapa[] = [
  "vendido",
  "perdido",
  "desqualificado",
  "agora_nao",
  "banco",
  "nao_contatar",
];

/** Mensagens do lead que chegaram depois da última resposta ou ação da SDR. */
export function aguardando(l: Lead): Evento[] {
  const fila: Evento[] = [];
  for (let i = l.eventos.length - 1; i >= 0; i--) {
    const e = l.eventos[i];
    if (tratou(e)) break;
    if (doLead(e)) fila.unshift(e);
  }
  // Em etapa encerrada, só conta se o lead voltou a falar depois de encerrar.
  const fechouEm = l.historico.at(-1)?.em;
  if (FECHADAS.includes(l.etapa) && fechouEm)
    return fila.filter((e) => ms(e.em) > ms(fechouEm));
  return fila;
}

/** Minutos desde a primeira mensagem do lead ainda sem resposta. */
export function espera(l: Lead, agora: string = REGUA.agora): number | null {
  if (l.nao_contatar) return null;
  const fila = aguardando(l);
  if (!fila.length) return null;
  return Math.max(0, Math.round((ms(agora) - ms(fila[0].em)) / 60000));
}

export type NivelEspera = "ok" | "atencao" | "critico";
export const nivelEspera = (min: number): NivelEspera =>
  min <= 5 ? "ok" : min <= 15 ? "atencao" : "critico";

export const duracao = (min: number) =>
  min < 60
    ? `${min} min`
    : min < 60 * 24
      ? `${Math.floor(min / 60)} h`
      : `${Math.floor(min / 1440)} d`;

export const naoLidas = (l: Lead) => aguardando(l).length;

const CONVERSA = ["mensagem", "audio", "ligacao", "resumo_ligacao"];

/** Última interação de conversa (ou o evento mais recente, se não houver). */
export function ultimaInteracao(l: Lead): Evento | null {
  for (let i = l.eventos.length - 1; i >= 0; i--)
    if (CONVERSA.includes(l.eventos[i].tipo)) return l.eventos[i];
  return l.eventos.at(-1) || null;
}

export type Previa = {
  tipo: "texto" | "audio" | "ligacao" | "ligacao_perdida" | "nota" | "sistema";
  texto: string;
  minha: boolean;
  em: string | null;
};
export function previa(l: Lead): Previa {
  const e = ultimaInteracao(l);
  if (!e) return { tipo: "sistema", texto: "Novo lead", minha: false, em: null };
  const minha = e.autor.papel === "sdr";
  if (e.tipo === "audio")
    return {
      tipo: "audio",
      texto: `Áudio de ${segundos(e.duracao || 0)}`,
      minha,
      em: e.em,
    };
  if (e.tipo === "ligacao")
    return {
      tipo: e.atendida ? "ligacao" : "ligacao_perdida",
      texto: e.atendida
        ? `Ligação de ${segundos(e.duracao || 0)}`
        : "Ligação não atendida",
      minha,
      em: e.em,
    };
  if (e.tipo === "resumo_ligacao")
    return { tipo: "nota", texto: "Resumo falado da ligação", minha, em: e.em };
  if (e.tipo === "mensagem") return { tipo: "texto", texto: e.texto, minha, em: e.em };
  return {
    tipo: "sistema",
    texto: e.tipo === "entrada" ? `Novo lead, via ${l.origem}` : e.texto,
    minha: false,
    em: e.em,
  };
}

export const segundos = (s: number) =>
  `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;

const fmt = (iso: string, o: Intl.DateTimeFormatOptions) =>
  new Date(iso).toLocaleString("pt-BR", { timeZone: FUSO, ...o });
const diaLocal = (iso: string) =>
  new Date(ms(iso) - 3 * 3600000).toISOString().slice(0, 10);
const diffDias = (iso: string, agora: string) =>
  Math.round(
    (ms(diaLocal(agora) + "T12:00:00Z") - ms(diaLocal(iso) + "T12:00:00Z")) /
      86400000,
  );

export const hora = (iso: string) =>
  fmt(iso, { hour: "2-digit", minute: "2-digit" });

/** Rótulo curto para a lista: hora, "ontem", dia da semana ou data. */
export function quando(iso: string | null, agora: string = REGUA.agora) {
  if (!iso) return "";
  const d = diffDias(iso, agora);
  if (d <= 0) return hora(iso);
  if (d === 1) return "ontem";
  if (d < 7) return fmt(iso, { weekday: "short" }).replace(".", "");
  return fmt(iso, { day: "2-digit", month: "2-digit" });
}

/** Separador de dia da conversa, no estilo do WhatsApp. */
export function rotuloDia(iso: string, agora: string = REGUA.agora) {
  const d = diffDias(iso, agora);
  if (d <= 0) return "Hoje";
  if (d === 1) return "Ontem";
  if (d < 7) {
    const w = fmt(iso, { weekday: "long" });
    return w.charAt(0).toUpperCase() + w.slice(1);
  }
  return fmt(iso, { day: "numeric", month: "long" });
}
export const mesmoDia = (a: string, b: string) => diaLocal(a) === diaLocal(b);

/** Rótulo de data e hora: "hoje 15h", "amanhã 10h", "ontem 14h", "qui 10h". */
export function rotuloCall(iso: string, agora: string = REGUA.agora) {
  const d = diffDias(iso, agora); // positivo = passado
  const h = fmt(iso, { hour: "2-digit", minute: "2-digit" }).replace(":00", "h");
  if (d === 0) return `hoje ${h}`;
  if (d === -1) return `amanhã ${h}`;
  if (d === 1) return `ontem ${h}`;
  if (Math.abs(d) < 7)
    return `${fmt(iso, { weekday: "short" }).replace(".", "")} ${h}`;
  return `${fmt(iso, { day: "2-digit", month: "2-digit" })} ${h}`;
}
/** Data futura curta: "amanhã", "seg", "01/03". */
export function rotuloFuturo(iso: string, agora: string = REGUA.agora) {
  const d = diffDias(iso, agora);
  if (d === 0) return "hoje";
  if (d === -1) return "amanhã";
  if (d < 0 && d > -7) return fmt(iso, { weekday: "short" }).replace(".", "");
  return fmt(iso, { day: "2-digit", month: "2-digit" });
}

/** Call agendada cujo horário passou e ainda não foi marcada. */
export const callParaMarcar = (l: Lead, agora: string = REGUA.agora) =>
  l.calls.find((c) => c.status === "agendada" && ms(c.inicio) <= ms(agora)) ||
  null;
export const proximaCall = (l: Lead, agora: string = REGUA.agora) =>
  l.calls
    .filter((c) => c.status === "agendada" && ms(c.inicio) > ms(agora))
    .sort((a, b) => ms(a.inicio) - ms(b.inicio))[0] || null;

export type Tom = "mut" | "ok" | "atencao" | "critico" | "ia";
export type Chip = { texto: string; tom: Tom };

/** Contexto mais útil para a linha da conversa. */
export function contexto(l: Lead, agora: string = REGUA.agora): Chip | null {
  // A etapa "Não contatar" já aparece no selo; nada mais a sinalizar.
  if (l.nao_contatar) return null;
  const marcar = callParaMarcar(l, agora);
  if (marcar)
    return { texto: `Marcar call de ${rotuloCall(marcar.inicio, agora)}`, tom: "atencao" };
  const prox = proximaCall(l, agora);
  if (prox) return { texto: `Call ${rotuloCall(prox.inicio, agora)}`, tom: "ok" };
  if (l.etapa === "agora_nao")
    return {
      texto: l.data_retorno ? `Retomar ${rotuloFuturo(l.data_retorno, agora)}` : "Agora não",
      tom: "mut",
    };
  if (l.etapa === "perdido")
    return { texto: l.motivo_perda ? `Motivo: ${l.motivo_perda}` : "Sem motivo", tom: "mut" };
  if (["banco", "desqualificado", "vendido"].includes(l.etapa)) return null;
  // Quem espera resposta já aparece com o cronômetro; follow-up seria redundante.
  if (espera(l, agora) !== null) return null;
  const fu = followups(l, { ...REGUA, agora }).find((x) => x.devido && !x.feito);
  if (fu)
    return {
      texto: `Follow-up D${fu.dia} ${mesmoDia(fu.em, agora) ? "hoje" : "atrasado"}`,
      tom: mesmoDia(fu.em, agora) ? "atencao" : "critico",
    };
  if (parado(l, { ...REGUA, agora }))
    return {
      texto: `Parado ${duracao(Math.round(horas(l.ultimo_contato || l.created_at, agora) * 60))}`,
      tom: "critico",
    };
  return null;
}

/** Reunião de 13/11: lead com call futura marcada. */
export const agendado = (l: Lead, agora: string = REGUA.agora) =>
  !l.nao_contatar && l.calls.some((c) => c.status === "agendada" && ms(c.inicio) >= ms(agora));
const FECHADO = ["vendido", "perdido", "desqualificado", "banco", "agora_nao", "nao_contatar"];
/**
 * Reunião de 13/11: qualificado sem call futura, e quem precisa remarcar
 * (no-show, call cancelada ou pediu para remarcar).
 */
export function aguardandoAgendamento(l: Lead, agora: string = REGUA.agora) {
  if (l.nao_contatar || FECHADO.includes(l.etapa)) return false;
  if (sugerirReagendar(l, agora)) return true;
  if (agendado(l, agora)) return false;
  return l.etapa === "qualificacao" || l.etapa === "no-show" || l.calls.some((c) => c.status === "cancelada");
}
export type FiltroInbox = "responder" | "quentes" | "ia" | "calls" | "aguardando_agendamento" | "agendados" | "parados" | "sem_contato" | "todos";
export function passaFiltro(l: Lead, f: FiltroInbox, agora: string = REGUA.agora) {
  if (f === "todos") return true;
  if (f === "quentes") return quente(l);
  if (f === "responder") return espera(l, agora) !== null;
  if (f === "ia") return !!(l.sugestao || l.revisao);
  if (f === "calls")
    return (
      !!callParaMarcar(l, agora) ||
      l.calls.some((c) => c.status === "agendada" && mesmoDia(c.inicio, agora))
    );
  if (f === "sem_contato") return semContatoSdr(l, { ...REGUA, agora });
  if (f === "agendados") return agendado(l, agora);
  if (f === "aguardando_agendamento") return aguardandoAgendamento(l, agora);
  return parado(l, { ...REGUA, agora });
}

/**
 * Prioridade: quem espera resposta (o mais antigo primeiro, reunião de 13/11),
 * sugestão da IA, call para marcar, follow-up do dia, depois o resto.
 * Saídas vão para o fim.
 */
export function prioridade(l: Lead, agora: string = REGUA.agora): [number, number] {
  const ultima = ultimaInteracao(l)?.em || l.created_at;
  const recencia = -ms(ultima);
  if (l.nao_contatar) return [9, recencia];
  const min = espera(l, agora);
  if (min !== null) return [0, -min];
  if (l.sugestao) return [1, recencia];
  if (callParaMarcar(l, agora)) return [2, recencia];
  if (followups(l, { ...REGUA, agora }).some((x) => x.devido && !x.feito && mesmoDia(x.em, agora)))
    return [3, recencia];
  if (SAIDAS_ETAPAS.includes(l.etapa) || l.etapa === "vendido") return [6, recencia];
  return [4, recencia];
}
export function ordenar(
  leads: Lead[],
  ordem: "prioridade" | "recentes",
  agora: string = REGUA.agora,
) {
  const lista = [...leads];
  if (ordem === "recentes")
    return lista.sort(
      (a, b) =>
        ms(ultimaInteracao(b)?.em || b.created_at) -
        ms(ultimaInteracao(a)?.em || a.created_at),
    );
  return lista.sort((a, b) => {
    const [pa, va] = prioridade(a, agora),
      [pb, vb] = prioridade(b, agora);
    return pa - pb || va - vb;
  });
}

/* ---------- Evidências: qual mensagem prova cada fato ---------- */
export type Evidencia = { chave: string; rotulo: string; trecho: string };
const ROTULOS_BANT: Record<string, string> = {
  orcamento: "Orçamento",
  decisor: "Decisor",
  necessidade: "Necessidade",
  prazo: "Prazo",
};
export function evidencias(l: Lead): Map<string, Evidencia[]> {
  const f = fatosEfetivos(l);
  const mapa = new Map<string, Evidencia[]>();
  if (!f) return mapa;
  const itens: Evidencia[] = [
    ...Object.entries(f.bant).map(([k, v]) => ({
      chave: `bant.${k}`,
      rotulo: ROTULOS_BANT[k],
      trecho: v.trecho,
    })),
    { chave: "dor", rotulo: "Dor", trecho: f.dor.trecho },
    { chave: "desejo", rotulo: "Desejo", trecho: f.desejo.trecho },
    ...f.objecoes.map((o, i) => ({
      chave: `objecao.${i}`,
      rotulo: "Objeção",
      trecho: o.trecho,
    })),
    { chave: "indicacao", rotulo: "Indicação", trecho: f.quem_indicou.trecho },
  ].filter((x) => x.trecho);
  for (const item of itens) {
    const ev = l.eventos.find(
      (e) =>
        ["mensagem", "audio", "resumo_ligacao"].includes(e.tipo) &&
        e.texto.includes(item.trecho),
    );
    if (!ev) continue;
    const lista = mapa.get(ev.id) || [];
    if (!lista.some((x) => x.rotulo === item.rotulo)) lista.push(item);
    mapa.set(ev.id, lista);
  }
  return mapa;
}
/** Evento que contém o trecho, para rolar até ele. */
export const eventoDoTrecho = (l: Lead, trecho: string) =>
  trecho
    ? l.eventos.find(
        (e) =>
          ["mensagem", "audio", "resumo_ligacao"].includes(e.tipo) &&
          e.texto.includes(trecho),
      )?.id || null
    : null;

/* ---------- Checklist da conversa (coaching) ---------- */
export type ItemChecklist = {
  item: string;
  rotulo: string;
  resultado: "fez" | "parcial" | "nao_fez";
  observacao: string;
  trecho: string;
};
export function checklist(l: Lead) {
  const q = l.analise?.qualidade || [];
  const itens: ItemChecklist[] = q
    .filter((x) => x.resultado !== "nao_se_aplica")
    .map((x) => ({
      item: x.item,
      rotulo: QUALIDADE[x.item] || x.item,
      resultado: x.resultado as ItemChecklist["resultado"],
      observacao: x.observacao,
      trecho: x.trecho,
    }));
  return {
    fortes: itens.filter((x) => x.resultado === "fez"),
    oportunidades: itens.filter((x) => x.resultado !== "fez"),
  };
}

/* ---------- Decisor: quem decide junto ---------- */
const PAPEIS: Record<string, [string, string]> = {
  conjuge: ["o cônjuge", "seu cônjuge"],
  esposa: ["a esposa", "sua esposa"],
  marido: ["o marido", "seu marido"],
  socio: ["o sócio", "seu sócio"],
  socia: ["a sócia", "sua sócia"],
  pai: ["o pai", "seu pai"],
  mae: ["a mãe", "sua mãe"],
};
/** Papéis de quem decide junto e ainda não está confirmado na call. */
export function decisoresPendentes(l: Lead): string[] {
  const f = fatosEfetivos(l);
  return (f?.decisores || [])
    .filter((d) => !/^(o pr[oó]prio|pr[oó]prio|lead|sozinh)/i.test(d.papel))
    .filter((d) => d.vai_estar_na_call !== "sim")
    .map((d) => d.papel.toLowerCase());
}
/** "os pais" / "seus pais", "o sócio" / "seu sócio"… */
export function quemDecide(l: Lead): { neutro: string; seu: string } | null {
  const p = decisoresPendentes(l);
  if (!p.length) return null;
  if (p.includes("pai") && p.includes("mae"))
    return { neutro: "os pais", seu: "seus pais" };
  const [neutro, seu] = PAPEIS[p[0]] || [p[0], p[0]];
  return { neutro, seu };
}
export const decisorPendente = (l: Lead) => quemDecide(l)?.neutro || null;

/* ---------- O que a última mensagem do lead já diz ---------- */
const SEU: Record<string, string> = {
  marido: "seu marido",
  esposa: "sua esposa",
  "cônjuge": "seu cônjuge",
  "sócio": "seu sócio",
  "sócia": "sua sócia",
  pai: "seu pai",
  "mãe": "sua mãe",
};
export type Leitura = {
  dia: string | null;
  horario: string;
  papel: string | null;
  comoFunciona: boolean;
  preco: boolean;
  disseNecessidade: boolean;
  dissePrazo: boolean;
};
/** Lê um texto do lead com regras simples, sem IA. */
function lerTexto(t: string): Leitura {
  const dia = t.match(
    /\b(segunda|terça|quarta|quinta|sexta|sábado|domingo)(?:-feira)?(?:\s+(à tarde|de manhã|à noite))?/i,
  );
  const papel = t.match(/\b(marido|esposa|cônjuge|sócio|sócia|pai|mãe)\b/i);
  const periodo = dia?.[2]?.toLowerCase() || "";
  return {
    dia: dia ? `${dia[1].toLowerCase()}${periodo ? " " + periodo : ""}` : null,
    horario: periodo.includes("manhã") ? "10h" : periodo.includes("noite") ? "19h" : "15h",
    papel: papel ? SEU[papel[1].toLowerCase()] || null : null,
    comoFunciona: /como funciona|como é que funciona|me explica/i.test(t),
    preco: /quanto custa|qual o valor|qual o preço|preço/i.test(t),
    disseNecessidade: /plant(ão|ões)|consultório|agenda|rotina/i.test(t),
    dissePrazo:
      /até (janeiro|fevereiro|março|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)|mês que vem|próximo mês|ano que vem|\d+ meses/i.test(
        t,
      ),
  };
}
/** Só as mensagens do lead ainda sem resposta. */
export const lerPendente = (l: Lead) =>
  lerTexto(
    aguardando(l)
      .map((e) => e.texto)
      .join(" "),
  );
/** A última mensagem do lead, respondida ou não. */
export const lerUltima = (l: Lead) => lerTexto(l.eventos.filter(doLead).at(-1)?.texto || "");
/** A IA leu a conversa antes da última mensagem do lead? */
export function sugestaoVencida(l: Lead): boolean {
  if (!l.sugestao || !l.analise) return false;
  const lida = ms(l.analise.analisado_em);
  const ultima = l.eventos.filter(doLead).at(-1);
  // O lead escreveu de novo, ou a etapa mudou depois da leitura.
  return (!!ultima && ms(ultima.em) > lida) || l.historico.some((h) => ms(h.em) > lida);
}
const DIAS_SEMANA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
/**
 * Próxima data do dia pedido, no fuso da operação: "quinta à tarde" + "15h"
 * vira "2026-11-19T15:00" (formato do campo de agenda). Hoje não conta.
 */
export function proximaData(dia: string, horario: string, agora: string = REGUA.agora) {
  const alvo = DIAS_SEMANA.indexOf(dia.split(" ")[0]);
  const hoje = new Date(diaLocal(agora) + "T12:00:00Z");
  let d = (alvo - hoje.getUTCDay() + 7) % 7;
  if (d === 0) d = 7;
  const data = new Date(hoje.getTime() + d * 86400000).toISOString().slice(0, 10);
  return `${data}T${horario.replace("h", "").padStart(2, "0")}:00`;
}
/** Desqualificar exige registrar antes a tentativa de requalificação. */
export const exigeRequalificacao = (l: Lead) =>
  l.sugestao?.etapa === "desqualificado" && !l.requalificado;
const comArtigo = (seu: string) => seu.replace(/^seu /, "o ").replace(/^sua /, "a ");
const capital = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** Nome do papel do decisor para exibir: "socio" vira "Sócio". */
export const PAPEL_NOME: Record<string, string> = {
  conjuge: "Cônjuge",
  esposa: "Esposa",
  marido: "Marido",
  socio: "Sócio",
  socia: "Sócia",
  pai: "Pai",
  mae: "Mãe",
};
export const nomePapel = (p: string) => PAPEL_NOME[p] || p.charAt(0).toUpperCase() + p.slice(1);

/* ---------- Próximo passo ---------- */
export type Passo = {
  titulo: string;
  detalhe: string;
  acao:
    | "responder"
    | "aceitar"
    | "marcar_call"
    | "confirmar_decisor"
    | "requalificar"
    | "agendar"
    | "followup"
    | "indicacao"
    | "retomar"
    | "revisar"
    | "nenhuma";
  rotulo: string;
};
export function proximoPasso(l: Lead, agora: string = REGUA.agora): Passo {
  const primeiro = l.nome.split(" ")[0];
  if (l.nao_contatar)
    return {
      titulo: "Contato encerrado",
      detalhe: "O lead pediu para parar. Nenhuma mensagem sai daqui.",
      acao: "nenhuma",
      rotulo: "",
    };
  const min = espera(l, agora);
  if (min !== null) {
    const lido = lerPendente(l);
    const junto = quemDecide(l)?.neutro || (lido.papel ? comArtigo(lido.papel) : null);
    const pista = lido.dia
      ? `Pediu ${lido.dia}. Confirme o horário${junto ? ` e chame ${junto} junto` : ""}.`
      : lido.papel
        ? `Quer decidir com ${lido.papel}. Marque com os dois.`
        : min <= 5
          ? "Ainda está quente."
          : "Quanto antes, maior a chance de agendar.";
    return {
      titulo: `Responder ${primeiro}`,
      detalhe: `${min < 1 ? "Acabou de escrever." : `Esperando há ${duracao(min)}.`} ${pista}`,
      acao: "responder",
      rotulo: "Usar resposta",
    };
  }
  const vencida = sugestaoVencida(l);
  if (l.sugestao && !vencida && exigeRequalificacao(l))
    return {
      titulo: "Requalificar antes de descartar",
      detalhe: "A IA sugere desqualificar. Antes, explore a urgência, o valor e os recursos.",
      acao: "requalificar",
      rotulo: "Registrar requalificação",
    };
  if (l.sugestao && !vencida)
    return {
      titulo: `Confirmar: ${nomeEtapa(l.sugestao.etapa)}`,
      detalhe: l.sugestao.motivo,
      acao: "aceitar",
      rotulo: "Aceitar sugestão",
    };
  const marcar = callParaMarcar(l, agora);
  if (marcar)
    return {
      titulo: "Marcar se a call aconteceu",
      detalhe: `Call de ${rotuloCall(marcar.inicio, agora)} ainda sem registro.`,
      acao: "marcar_call",
      rotulo: "Call realizada",
    };
  const prox = proximaCall(l, agora);
  const decisor = decisorPendente(l);
  const ultima = lerUltima(l);
  if (ultima.dia && !prox && l.etapa !== "vendido") {
    const junto = decisor || (ultima.papel ? comArtigo(ultima.papel) : null);
    return {
      titulo: "Agendar a call",
      detalhe: `${primeiro} pediu ${ultima.dia}. Marque${junto ? ` e confirme ${junto} junto` : ""}.`,
      acao: "agendar",
      rotulo: "Agendar call",
    };
  }
  if (prox && !prox.decisor_confirmado)
    return {
      titulo: decisor
        ? `Trazer ${decisor} para a call`
        : "Confirmar quem decide junto",
      detalhe: `Call ${rotuloCall(prox.inicio, agora)}. Quem decide precisa estar presente.`,
      acao: "confirmar_decisor",
      rotulo: "Usar resposta",
    };
  if (l.sugestao && vencida)
    return {
      titulo: "Rever a sugestão da IA",
      detalhe: "A conversa andou depois da leitura. Aceite ou recuse com o que sabe agora.",
      acao: "revisar",
      rotulo: "Ver sugestão",
    };
  if (
    l.bant_fora &&
    !l.requalificado &&
    !SAIDAS_ETAPAS.includes(l.etapa) &&
    l.etapa !== "vendido"
  )
    return {
      titulo: "Tentar requalificar",
      detalhe: "O formulário veio fora do critério. Explore a dor e o momento antes de descartar.",
      acao: "requalificar",
      rotulo: "Registrar requalificação",
    };
  if (l.etapa === "qualificacao" && !l.calls.some((c) => c.status === "agendada"))
    return {
      titulo: "Agendar a call",
      detalhe: "Qualificado e sem call na agenda.",
      acao: "agendar",
      rotulo: "Agendar call",
    };
  const fu = followups(l, { ...REGUA, agora }).find((x) => x.devido && !x.feito);
  if (fu)
    return {
      titulo: `Follow-up D${fu.dia}`,
      detalhe: "Mande algo de valor, sem cobrança.",
      acao: "followup",
      rotulo: "Usar resposta",
    };
  if (l.etapa === "vendido") {
    // Reunião de 13/11: pedido já feito não volta como próximo passo.
    const pedido = pedidosDeIndicacao(l)[0];
    if (!pedido)
      return {
        titulo: "Pedir indicação",
        detalhe: "Momento de vitória é o melhor momento para pedir.",
        acao: "indicacao",
        rotulo: "Usar resposta",
      };
    return {
      titulo: "Indicação pedida",
      detalhe: `Pedido em ${pedido.em.slice(8, 10)}/${pedido.em.slice(5, 7)}. Quem chegar indicado entra com o nome de quem indicou.`,
      acao: "nenhuma",
      rotulo: "",
    };
  }
  if (l.etapa === "agora_nao" && l.data_retorno)
    return {
      titulo: `Retomar ${rotuloFuturo(l.data_retorno, agora)}`,
      detalhe: "Combinado com o lead. Volte na data com algo novo.",
      acao: "retomar",
      rotulo: "",
    };
  return {
    titulo: "Nada pendente",
    detalhe: "Conversa em dia.",
    acao: "nenhuma",
    rotulo: "",
  };
}

/* ---------- Respostas sugeridas ---------- */
const DIA_CALL = "amanhã às 10h ou às 15h";
export function respostas(l: Lead, agora: string = REGUA.agora): string[] {
  if (l.nao_contatar) return [];
  const nome = l.nome.split(" ")[0];
  const f = fatosEfetivos(l);
  const falta = (k: "orcamento" | "decisor" | "necessidade" | "prazo") =>
    !f || f.bant[k].status === "nao_colhido";
  const lista: string[] = [];
  const add = (t: string) => {
    if (!lista.includes(t)) lista.push(t);
  };
  const prox = proximaCall(l, agora);
  const decide = quemDecide(l);
  const decisor = decide?.seu || null;
  const esperando = espera(l, agora) !== null;
  const objecaoPreco = f?.objecoes.some((o) => /pre[cç]o|valor|investi/i.test(o.tipo + o.texto));

  // Lead novo com formulário e sem contato: a primeira mensagem já vem montada.
  const primeira = rascunhoPrimeiroContato(l);
  if (primeira) add(primeira);
  const lido = esperando ? lerPendente(l) : null;
  if (lido?.dia) {
    const junto = decide?.seu === "seus pais" ? ", com seus pais" : decisor || lido.papel ? ", com vocês dois" : "";
    add(`Combinado! ${capital(lido.dia)} funciona. Pode ser às ${lido.horario}${junto}?`);
  } else if (lido?.papel)
    add(`Que ótimo, ${nome}! Vamos marcar com você e ${lido.papel}? Tenho ${DIA_CALL}.`);
  if (lido?.preco)
    add(`Os valores a gente apresenta na call, com as formas de pagamento. Tenho ${DIA_CALL}, qual fica melhor?`);
  else if (lido?.comoFunciona)
    add(`Te explico numa call rápida: a gente olha sua escala e o que trava a transição. Tenho ${DIA_CALL}, qual fica melhor?`);
  if (l.etapa === "banco" || l.etapa === "agora_nao")
    add(`Que bom te ver por aqui, ${nome}! O que mudou desde a última conversa?`);
  if (esperando && decisor && !prox && !lido?.dia)
    add(`Ótimo! Tenho ${DIA_CALL} pra conversar com vocês. Qual fica melhor?`);
  if (prox && decisor && !prox.decisor_confirmado)
    add(`Consegue trazer ${decisor} pra call de ${rotuloCall(prox.inicio, agora)}? Fica mais fácil decidir junto.`);
  if (prox && !decisor && !prox.decisor_confirmado)
    add(`Pra call de ${rotuloCall(prox.inicio, agora)}: tem mais alguém que decide isso com você?`);
  if (l.bant_fora && !l.requalificado)
    add("O que acontece se nada mudar nos próximos meses?");
  if (falta("necessidade") && !lido?.disseNecessidade) add("O que mais pesa na sua rotina hoje?");
  if (falta("decisor") && !decisor && !lido?.papel) add("Quem participa dessa decisão com você?");
  if (falta("prazo") && !lido?.dissePrazo) add("Quando faria sentido começar de verdade?");
  if (falta("orcamento"))
    add("Pra um passo desses, como você costuma se organizar pra investir?");
  if (objecaoPreco)
    add("Faz sentido. Na call a gente vê valores e formas de pagamento com calma.");
  if (l.etapa === "qualificacao" && !l.calls.some((c) => c.status === "agendada"))
    add(`Tenho ${DIA_CALL} pra call. Qual fica melhor pra você?`);
  if (l.etapa === "vendido")
    add("Conhece algum colega que também quer sair do plantão? Posso chamar com carinho.");
  if (!lista.length)
    add(`Separei um caso de ${l.especialidade.toLowerCase()} parecido com o seu. Posso te mandar?`);
  return lista.slice(0, 3);
}

/* ---------- Trilha do funil ---------- */
export function trilha(l: Lead) {
  const atual = ETAPAS.findIndex((e) => e.id === l.etapa);
  // Em saídas, a trilha mostra até a última etapa do funil alcançada.
  const alcancada =
    atual >= 0
      ? atual
      : Math.max(
          0,
          ...l.historico.map((h) => ETAPAS.findIndex((e) => e.id === h.para)),
        );
  const sugerida = l.sugestao?.etapa
    ? ETAPAS.findIndex((e) => e.id === l.sugestao!.etapa)
    : -1;
  return ETAPAS.map((e, i) => ({
    ...e,
    estado:
      atual >= 0 && i === atual
        ? ("atual" as const)
        : i <= alcancada
          ? ("feito" as const)
          : i === sugerida
            ? ("sugerida" as const)
            : ("futuro" as const),
  }));
}

export const motivoValido = (m: string | null) => !!m && MOTIVOS.includes(m);

/** Cor de etapa (variável CSS) para anel do avatar e selo. */
export function corEtapa(etapa: Etapa) {
  const mapa: Partial<Record<Etapa, string>> = {
    novo: "novo",
    contatado: "contatado",
    respondido: "respondido",
    qualificacao: "qualificacao",
    agendado: "agendado",
    call_feita: "call",
    vendido: "vendido",
    "no-show": "agora",
    perdido: "saida",
    desqualificado: "saida",
    agora_nao: "agora",
    banco: "banco",
    nao_contatar: "saida",
  };
  return `var(--st-${mapa[etapa] || "novo"})`;
}

export const iniciais = (nome: string) => {
  const p = nome
    .split(" ")
    .filter(Boolean)
    .filter((n) => !/^(dr|dra)\.?$/i.test(n));
  return `${p[0]?.[0] || ""}${p.at(-1)?.[0] || ""}`.toUpperCase();
};
