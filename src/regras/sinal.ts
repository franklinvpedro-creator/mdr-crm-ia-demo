/**
 * Sinal (reunião de 13/11): quem pagou sinal, quem converteu, quem desistiu e
 * a recuperação de quem desistiu. Funções puras.
 *
 * Na base antiga o pagamento não tinha tipo: até R$ 10 mil conta como sinal e
 * acima disso como venda integral. Pagamento novo já nasce com o tipo.
 * Autor: Pedro.
 */
import type { Evento, Lead } from "../modelo";
import { EQUIPE, REGUA } from "../config";
import { aplicarEvento, horas, ms } from "./motor";
import demo from "../dados/sinais-demo.json";

type Pagamento = Lead["pagamentos"][number];
export const LIMITE_SINAL_ANTIGO = 10000;
export const tipoPagamento = (p: Pagamento): "sinal" | "restante" | "venda" => p.tipo ?? (p.valor < LIMITE_SINAL_ANTIGO ? "sinal" : "venda");

export type EstadoSinal = "em_aberto" | "converteu" | "desistiu" | "recuperado" | "nao_recuperou";
export const NOME_ESTADO_SINAL: Record<EstadoSinal, string> = {
  em_aberto: "Em aberto",
  converteu: "Converteu",
  desistiu: "Desistiu",
  recuperado: "Recuperado",
  nao_recuperou: "Não recuperou",
};
export type Sinal = {
  lead: Lead;
  estado: EstadoSinal;
  valor: number;
  em: string;
  dias: number;
  sdr: string;
  motivo: string | null;
};
/** Estado do sinal do lead, ou null se ele não pagou sinal. */
export function estadoSinal(l: Lead, agora: string = REGUA.agora): Sinal | null {
  const sinais = l.pagamentos.filter((p) => tipoPagamento(p) === "sinal");
  if (!sinais.length) return null;
  const primeiro = sinais[0];
  const acoes = l.eventos.filter((e) => e.tipo === "sinal");
  const desistiu = acoes.filter((e) => e.payload?.acao === "desistiu").at(-1);
  const recuperou = acoes.filter((e) => e.payload?.acao === "recuperou").at(-1);
  const naoRecuperou = acoes.filter((e) => e.payload?.acao === "nao_recuperou").at(-1);
  const pagouResto = l.pagamentos.some((p) => tipoPagamento(p) === "restante" || tipoPagamento(p) === "venda");
  let estado: EstadoSinal = "em_aberto";
  if (desistiu && (!recuperou || ms(recuperou.em) < ms(desistiu.em))) estado = naoRecuperou && ms(naoRecuperou.em) > ms(desistiu.em) ? "nao_recuperou" : "desistiu";
  else if (recuperou) estado = pagouResto ? "converteu" : "recuperado";
  else if (pagouResto) estado = "converteu";
  return {
    lead: l,
    estado,
    valor: sinais.reduce((n, p) => n + p.valor, 0),
    em: primeiro.em,
    dias: Math.floor(horas(primeiro.em, agora) / 24),
    sdr: EQUIPE.find((s) => s.id === l.sdr_id)?.nome || "SDR",
    motivo: (desistiu?.payload?.motivo as string) || null,
  };
}
export function sinais(leads: Lead[], agora: string = REGUA.agora): Sinal[] {
  return leads
    .map((l) => estadoSinal(l, agora))
    .filter((x): x is Sinal => !!x)
    .sort((a, b) => ms(a.em) - ms(b.em));
}
export function resumoSinais(leads: Lead[], agora: string = REGUA.agora) {
  const s = sinais(leads, agora);
  const conta = (e: EstadoSinal) => s.filter((x) => x.estado === e).length;
  const convertidos = conta("converteu");
  return {
    pagos: s.length,
    emAberto: conta("em_aberto"),
    converteu: convertidos,
    desistiu: conta("desistiu"),
    recuperado: conta("recuperado"),
    naoRecuperou: conta("nao_recuperou"),
    conversao: s.length ? Math.round((100 * convertidos) / s.length) : null,
    valor: s.reduce((n, x) => n + x.valor, 0),
  };
}
/** Tarefas de recuperação: quem desistiu e ainda não teve resultado. */
export const recuperacoes = (leads: Lead[], agora: string = REGUA.agora) =>
  sinais(leads, agora).filter((x) => x.estado === "desistiu" && !x.lead.nao_contatar);

/** Sinais fictícios da demonstração (convertido, desistente). */
export function aplicarSinaisDemo(leads: Lead[]): Lead[] {
  const evs = demo as Evento[];
  return leads.map((l) => evs.filter((e) => e.lead_id === l.id).reduce((x, e) => aplicarEvento(x, e), l));
}
