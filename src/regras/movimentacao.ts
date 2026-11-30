import { REGUA } from "../config";
import type { Etapa, Lead } from "../modelo";
import { ms } from "./motor";

export type PlanoMovimento =
  | { tipo: "mover"; etapa?: Etapa }
  | { tipo: "agenda"; etapa: "agendado" }
  | { tipo: "pagamento"; etapa: "vendido" }
  | {
      tipo: "marcar_call";
      etapa: "call_feita" | "no-show";
      callId: string;
      status: "realizada" | "no_show";
    }
  | { tipo: "bloqueado"; mensagem: string };

/**
 * Arrastar o card escolhe a ação adequada, mas não cria evidência comercial.
 * Agenda, comparecimento e venda continuam passando pelos registros próprios.
 */
export function planejarMovimento(
  lead: Lead,
  destino?: Etapa,
  agora: string = REGUA.agora,
): PlanoMovimento {
  if (lead.nao_contatar || lead.etapa === "nao_contatar")
    return {
      tipo: "bloqueado",
      mensagem:
        "Este lead pediu para não receber contato. O bloqueio não pode ser revertido na demonstração.",
    };

  if (destino === undefined) return { tipo: "mover" };
  if (destino === lead.etapa)
    return {
      tipo: "bloqueado",
      mensagem: "O lead já está nesta etapa. Escolha outra coluna.",
    };

  if (destino === "agendado") return { tipo: "agenda", etapa: destino };
  if (destino === "vendido") {
    if (lead.calls.length) return { tipo: "pagamento", etapa: destino };
    return {
      tipo: "bloqueado",
      mensagem:
        "Para registrar a venda, agende uma call e vincule o pagamento ou sinal a ela.",
    };
  }

  if (destino === "call_feita" || destino === "no-show") {
    if (!Number.isFinite(ms(agora)))
      return {
        tipo: "bloqueado",
        mensagem:
          "O relógio da demonstração é inválido. Confira a configuração.",
      };
    const pendentes = lead.calls.filter((call) => call.status === "agendada");
    // Ordena uma cópia para nunca alterar a agenda recebida nem seu histórico.
    const elegivel = pendentes
      .filter(
        (call) =>
          Number.isFinite(ms(call.inicio)) && ms(call.inicio) <= ms(agora),
      )
      .sort((a, b) => ms(b.inicio) - ms(a.inicio))[0];
    if (elegivel)
      return {
        tipo: "marcar_call",
        etapa: destino,
        callId: elegivel.id,
        status: destino === "call_feita" ? "realizada" : "no_show",
      };

    if (pendentes.some((call) => ms(call.inicio) > ms(agora)))
      return {
        tipo: "bloqueado",
        mensagem:
          "O horário da call ainda não chegou. Registre realizada ou no-show depois do horário agendado.",
      };
    return {
      tipo: "bloqueado",
      mensagem: lead.calls.length
        ? "Não há call pendente para marcar. Confira o resultado registrado ou agende uma nova call."
        : "Este lead ainda não tem call. Agende uma call antes de registrar realizada ou no-show.",
    };
  }

  return { tipo: "mover", etapa: destino };
}
