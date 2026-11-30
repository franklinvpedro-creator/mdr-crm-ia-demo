/**
 * Ligações (reunião de 13/11, item 10): resultado de cada ligação e números
 * por SDR (ligações, atendidas, duração média e resultado). Ligação antiga,
 * sem resultado, vale pelo que foi registrado: atendida conta como
 * "conversou" e não atendida como "não atendeu".
 * Funções puras. Gravação e transcrição automáticas dependem da integração
 * com o WhatsApp ou a telefonia: na demo, a ligação é registrada à mão.
 * Autor: Pedro.
 */
import type { Evento, Lead } from "../modelo";
import { EQUIPE } from "../config";
import { hidratar, ms } from "./motor";
import { sementes } from "../dados";
import demo from "../dados/ligacoes-demo.json";

export type ResultadoLigacao = "agendou" | "conversou" | "sem_interesse" | "nao_atendeu" | "caixa_postal";
export const RESULTADOS_LIGACAO: { id: ResultadoLigacao; nome: string; atendida: boolean }[] = [
  { id: "agendou", nome: "Agendou call", atendida: true },
  { id: "conversou", nome: "Conversou, sem agendar", atendida: true },
  { id: "sem_interesse", nome: "Sem interesse", atendida: true },
  { id: "nao_atendeu", nome: "Não atendeu", atendida: false },
  { id: "caixa_postal", nome: "Caixa postal", atendida: false },
];
export const nomeResultadoLigacao = (r: ResultadoLigacao) => RESULTADOS_LIGACAO.find((x) => x.id === r)!.nome;
export const atendeu = (r: ResultadoLigacao) => RESULTADOS_LIGACAO.find((x) => x.id === r)!.atendida;
export const resultadoValido = (r: unknown): r is ResultadoLigacao => RESULTADOS_LIGACAO.some((x) => x.id === r);
/** Resultado da ligação; a antiga, sem resultado, vale pela atendida. */
export function resultadoDaLigacao(e: Evento): ResultadoLigacao {
  const r = e.payload?.resultado;
  if (resultadoValido(r)) return r;
  return e.atendida ? "conversou" : "nao_atendeu";
}
export const ligacoesDoLead = (l: Lead) => l.eventos.filter((e) => e.tipo === "ligacao");
export type LinhaLigacoes = {
  sdr: string;
  ligacoes: number;
  atendidas: number;
  /** Atendidas sobre ligações, em %. Null sem ligação. */
  pctAtendidas: number | null;
  /** Duração média das atendidas, em minutos (uma casa). Null sem atendida. */
  duracaoMedia: number | null;
  porResultado: Record<ResultadoLigacao, number>;
};
export function ligacoesPorSdr(leads: Lead[], sdrs: string[] = EQUIPE.filter((e) => e.papel === "sdr").map((e) => e.id)): LinhaLigacoes[] {
  const todas = leads.flatMap(ligacoesDoLead);
  return sdrs.map((sdr) => {
    const minhas = todas.filter((e) => e.autor.id === sdr);
    const atendidas = minhas.filter((e) => atendeu(resultadoDaLigacao(e)));
    const porResultado = Object.fromEntries(RESULTADOS_LIGACAO.map((r) => [r.id, 0])) as Record<ResultadoLigacao, number>;
    for (const e of minhas) porResultado[resultadoDaLigacao(e)]++;
    const segundos = atendidas.reduce((s, e) => s + (e.duracao || 0), 0);
    return {
      sdr,
      ligacoes: minhas.length,
      atendidas: atendidas.length,
      pctAtendidas: minhas.length ? Math.round((atendidas.length / minhas.length) * 100) : null,
      duracaoMedia: atendidas.length ? Math.round((segundos / atendidas.length / 60) * 10) / 10 : null,
      porResultado,
    };
  });
}

/* ---------- Dados fictícios da demonstração (só a App aplica) ---------- */
type LigacaoDemo = { id: string; lead_id: string; em: string; autor: string; resultado: ResultadoLigacao; duracao: number; texto?: string };
/** Evento de ligação no formato do motor. */
export function eventoLigacao(x: LigacaoDemo): Evento {
  const autor = EQUIPE.find((e) => e.id === x.autor)!;
  const atendida = atendeu(x.resultado);
  return {
    id: x.id,
    lead_id: x.lead_id,
    tipo: "ligacao",
    em: x.em,
    canal: "whatsapp",
    direcao: "saida",
    autor: { id: autor.id, nome: autor.nome, papel: autor.papel },
    texto: x.texto || (atendida ? "Ligação atendida." : "Ligação não atendida."),
    atendida,
    duracao: atendida ? x.duracao : 0,
    payload: { resultado: x.resultado },
  };
}
export const eventosLigacaoDemo = () => (demo as { eventos: LigacaoDemo[] }).eventos.map(eventoLigacao);
/**
 * Põe eventos da demo no meio do histórico (refaz o lead pela semente), sem
 * mudar o último contato quando entram antes dele. Roda primeiro, antes das
 * outras camadas da demo.
 */
export function comEventosNoMeio(leads: Lead[], extras: Evento[]): Lead[] {
  return leads.map((l) => {
    const meus = extras.filter((e) => e.lead_id === l.id);
    const s = sementes.find((x) => x.id === l.id);
    if (!meus.length || !s) return l;
    return hidratar({ ...s, eventos: [...s.eventos, ...meus].sort((a, b) => ms(a.em) - ms(b.em)) });
  });
}
export const comLigacoesDemo = (leads: Lead[]) => comEventosNoMeio(leads, eventosLigacaoDemo());
