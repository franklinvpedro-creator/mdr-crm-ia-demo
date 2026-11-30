/**
 * Consulta da agenda do CRM (reunião de 13/11): a semana do closer com cada
 * horário livre ou ocupado. A agenda do CRM é a principal; marcar e reagendar
 * passam pela checagem de conflito. O gestor vê o lead de cada horário.
 * Autor: Pedro.
 */
import { CalendarRange } from "lucide-react";
import type { Lead } from "../modelo";
import { REGUA } from "../config";
import { CLOSERS, semanaDoCloser } from "../regras/agenda-crm";

const hora = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { timeZone: "America/Fortaleza", hour: "2-digit", minute: "2-digit" });

export function AgendaCloser({ leads, verLead = true }: { leads: Lead[]; verLead?: boolean }) {
  const closer = CLOSERS[0];
  const dias = semanaDoCloser(leads, REGUA.agora, closer);
  const horas = [...new Set(dias.flatMap((d) => d.slots.map((s) => hora(s.inicio))))].sort();
  const livres = dias.reduce((n, d) => n + d.slots.filter((s) => !s.ocupado && new Date(s.inicio).getTime() >= new Date(REGUA.agora).getTime()).length, 0);
  return (
    <section className="panel rn-painel rn-agenda" aria-label="Agenda do closer" data-testid="agenda-closer">
      <div className="panel-head">
        <div>
          <h2>
            <CalendarRange size={17} /> Agenda do {closer.nome}
          </h2>
          <p>
            A agenda do CRM é a principal. Não dá para marcar em cima de outra call: o sistema mostra os próximos horários livres. {livres} livres nos
            próximos dias de call.
          </p>
        </div>
      </div>
      <div className="table-scroll">
        <table className="rn-grade-agenda">
          <thead>
            <tr>
              <th>Hora</th>
              {dias.map((d) => (
                <th key={d.dia}>{d.nome}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {horas.map((h) => (
              <tr key={h}>
                <td>{h}</td>
                {dias.map((d) => {
                  const s = d.slots.find((x) => hora(x.inicio) === h);
                  if (!s) return <td key={d.dia} />;
                  const passou = new Date(s.inicio).getTime() < new Date(REGUA.agora).getTime();
                  return (
                    <td key={d.dia} data-testid={`slot-${d.dia}-${h}`} className={s.ocupado ? "ocupado" : passou ? "passou" : "livre"}>
                      {s.ocupado ? (verLead ? s.ocupado.lead.nome : "Ocupado") : passou ? "" : "Livre"}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
