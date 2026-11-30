/**
 * Agenda do dia e da semana, dentro da Prospecção: calls marcadas, decisor,
 * os três lembretes programados e a sugestão de reagendar. Nada é enviado.
 * Autor: Pedro.
 */
import { useState } from "react";
import { CalendarClock } from "lucide-react";
import type { Lead } from "../modelo";
import { REGUA } from "../config";
import { agenda, diaHora, type SugestaoReagendar } from "../regras/agenda";
import { Pill, data } from "./ui";
import type { Script } from "../regras/scripts";
import { provaSugerida } from "../regras/provas";

/** Reunião de 13/11: nutrição até a call, só com script aprovado da categoria. */
function nutricao(scripts: Script[], inicio: string, agora: string) {
  if (new Date(inicio).getTime() - new Date(agora).getTime() <= 24 * 3600000) return null;
  return scripts.find((s) => s.categoria === "nutricao" && s.status === "aprovado") || false;
}

export function AgendaCalls({
  leads,
  reagendar,
  scripts = [],
  cancelar,
  criarScript,
}: {
  leads: Lead[];
  reagendar: (l: Lead, s: SugestaoReagendar) => void;
  scripts?: Script[];
  cancelar?: (l: Lead, callId: string) => void;
  criarScript?: () => void;
}) {
  const [periodo, setPeriodo] = useState<"dia" | "semana">("semana");
  const itens = agenda(leads, periodo, REGUA.agora);
  return (
    <section className="panel au-agenda" aria-label="Agenda de calls" data-testid="agenda-calls">
      <div className="panel-head">
        <div>
          <h2>
            <CalendarClock size={17} /> Agenda de calls
          </h2>
          <p>Cada call marcada ganha três lembretes: 24 h, 2 h e 10 min antes. Na versão real, saem pelo WhatsApp.</p>
        </div>
        <div className="sc-seg" role="radiogroup" aria-label="Período da agenda">
          {(
            [
              ["dia", "Hoje"],
              ["semana", "Semana"],
            ] as const
          ).map(([id, nome]) => (
            <button key={id} role="radio" aria-checked={periodo === id} className={periodo === id ? "on" : ""} onClick={() => setPeriodo(id)}>
              {nome}
            </button>
          ))}
        </div>
      </div>
      {itens.length ? (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Quando</th>
                <th>Lead</th>
                <th>Quem decide</th>
                <th>Lembretes</th>
                <th>Até a call</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {itens.map((i) => (
                <tr key={i.call.id} data-testid={`agenda-${i.call.id}`}>
                  <td>
                    <b>{diaHora(i.call.inicio)}</b>
                    <small>{i.sdr}</small>
                  </td>
                  <td>{i.lead.nome}</td>
                  <td>{i.call.decisor_confirmado ? <Pill tone="green">Confirmado</Pill> : <Pill tone="amber">Falta confirmar</Pill>}</td>
                  <td>
                    <span className="au-lembretes">
                      {i.lembretes.map((r) => (
                        <span key={r.id} className={`pill ${r.status === "programado" ? "green" : ""}`} title={r.texto}>
                          {r.rotulo}: {r.status === "programado" ? data(r.em) : "horário passou"}
                        </span>
                      ))}
                    </span>
                  </td>
                  <td data-testid={`nutricao-${i.call.id}`}>
                    {(() => {
                      const n = nutricao(scripts, i.call.inicio, REGUA.agora);
                      if (n === null) return <small>Faltam menos de 24 h: só os lembretes.</small>;
                      // Reunião de 13/11: a nutrição pode levar uma prova social da especialidade.
                      const pv = provaSugerida(i.lead);
                      if (n)
                        return (
                          <small>
                            Nutrição: {n.titulo}
                            {pv && <>. Prova sugerida: {pv.titulo}</>}
                          </small>
                        );
                      return (
                        <span className="rn-acoes">
                          <small>Sem script de nutrição aprovado.{pv && <> Prova sugerida: {pv.titulo}.</>}</small>
                          {criarScript && (
                            <button className="text-button" onClick={criarScript}>
                              Criar script
                            </button>
                          )}
                        </span>
                      );
                    })()}
                  </td>
                  <td>
                    <div className="rn-acoes">
                      {i.reagendar && (
                        <button className="btn primary" onClick={() => reagendar(i.lead, i.reagendar!)} title={`“${i.reagendar.motivo}”`}>
                          Reagendar para {diaHora(i.reagendar.novoInicio)}
                        </button>
                      )}
                      {cancelar && (
                        <button className="text-button" onClick={() => cancelar(i.lead, i.call.id)}>
                          Cancelar
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty">Nenhuma call marcada {periodo === "dia" ? "para hoje" : "nos próximos 7 dias"}.</div>
      )}
    </section>
  );
}
