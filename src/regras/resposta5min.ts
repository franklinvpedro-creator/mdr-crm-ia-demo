/**
 * Lead respondido em 5 minutos: rascunho da primeira mensagem montado com o
 * que o lead escreveu no formulário, e alerta para o gestor quando um lead
 * novo passa de 5 minutos sem mensagem da SDR. Nada sai sozinho.
 * Autor: Pedro.
 */
import type { Lead } from "../modelo";
import { EQUIPE, REGUA } from "../config";
import { ms } from "./motor";

export const LIMITE_MIN = 5;
/** Lead que ainda não recebeu nenhuma mensagem, áudio ou ligação da SDR. */
export const semContatoSdr = (l: Lead) =>
  !l.eventos.some(
    (e) => e.autor.papel === "sdr" && e.direcao === "saida" && ["mensagem", "audio", "ligacao"].includes(e.tipo),
  );
const minuscula = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);
const semPonto = (t: string) => t.trim().replace(/[.!]+$/, "");

/**
 * Primeira mensagem: abre com "E aí, [nome], beleza?", começa pela dor e pelo
 * desejo que o lead escreveu e termina com uma pergunta. Sem promessa e sem
 * urgência. Só para lead novo com formulário, sem contato da SDR e que não
 * pediu para parar. A SDR edita e registra; nada é enviado sozinho.
 */
export function rascunhoPrimeiroContato(l: Lead): string | null {
  if (l.nao_contatar || !l.formulario || !semContatoSdr(l)) return null;
  const f = l.formulario;
  const nome = l.nome.split(" ")[0];
  const dor = f.semana ? semPonto(minuscula(f.semana)) : "";
  const desejo = f.desejo ? semPonto(minuscula(f.desejo)) : "";
  const partes = [`E aí, ${nome}, beleza?`];
  if (dor && desejo) partes.push(`Vi no seu formulário: ${dor}, e você quer ${desejo}.`);
  else if (dor) partes.push(`Vi no seu formulário: ${dor}.`);
  else if (desejo) partes.push(`Vi no seu formulário que você quer ${desejo}.`);
  partes.push(dor ? "O que mais pesa nisso hoje?" : "O que mais pesa na sua rotina hoje?");
  return partes.join(" ");
}

export type AlertaSemResposta = { lead: Lead; sdr: string; minutos: number };
/** Lead novo há mais de 5 minutos sem mensagem da SDR, do que espera mais para o que espera menos. */
export function alertasSemResposta(leads: Lead[], agora: string = REGUA.agora): AlertaSemResposta[] {
  return leads
    // Lead novo = ainda sem primeiro contato (o formulário no critério já o leva a Qualificação).
    .filter((l) => !l.nao_contatar && !l.primeiro_contato && semContatoSdr(l) && !["perdido", "desqualificado", "banco", "agora_nao"].includes(l.etapa))
    .map((l) => ({
      lead: l,
      sdr: EQUIPE.find((s) => s.id === l.sdr_id)?.nome || "SDR",
      minutos: Math.floor((ms(agora) - ms(l.created_at)) / 60000),
    }))
    .filter((a) => a.minutos > LIMITE_MIN)
    .sort((a, b) => b.minutos - a.minutos);
}
/** "7 min", "3 h", "2 d". */
export const tempoEspera = (min: number) =>
  min < 60 ? `${min} min` : min < 1440 ? `${Math.floor(min / 60)} h` : `${Math.floor(min / 1440)} d`;
