import raw from "./leads.json";
import aoVivo from "./ao-vivo.json";
import type { Evento, SeedLead } from "../modelo";
import { hidratar } from "../regras/motor";
import origemExtra from "./origem-extra.json";
import novosAgora from "./novos-agora.json";
import agendaExtra from "./agenda-extra.json";
import { converterOrigemAntiga } from "../regras/origem";
/**
 * Base fictícia gerada por scripts/gerar-dados.py, mais três mensagens
 * "ao vivo" (ao-vivo.json) que chegam minutos antes do relógio da demonstração.
 * Elas dão à tela Conversas esperas recentes de 3, 9 e 22 minutos.
 */
export const sementes = (raw as SeedLead[]).map((s) => ({
  ...s,
  // Origem na lista fechada e campos de aquisição (UTM, anúncio, ref, @, opt-in).
  ...converterOrigemAntiga(s.origem),
  ...((origemExtra as Record<string, Partial<SeedLead>>)[s.id] || {}),
  eventos: [
    ...s.eventos,
    ...(aoVivo as Evento[]).filter((e) => e.lead_id === s.id),
    // Call marcada e pedido para remarcar (automações, fase 5).
    ...(agendaExtra as Evento[]).filter((e) => e.lead_id === s.id),
  ],
})).concat(
  // Dois leads novos, 3 e 7 minutos antes do relógio, ainda sem mensagem da SDR.
  novosAgora as SeedLead[],
);
export const criarBase = () => sementes.map((s) => hidratar(s));
