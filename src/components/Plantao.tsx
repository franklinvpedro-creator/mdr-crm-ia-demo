/**
 * Plantão fora do horário na Prospecção (reunião de 13/11): quem chegou depois
 * das 17h aparece para as SDRs assumirem em 3 min e chamarem em 2 min. Sem
 * isso, o sistema oferece à próxima SDR com folga. Nada é enviado.
 * Autor: Pedro.
 */
import { MoonStar } from "lucide-react";
import type { Lead } from "../modelo";
import { EQUIPE, REGUA } from "../config";
import { hhmm, periodo, plantao, type EstadoPlantao } from "../regras/plantao";
import { Pill } from "./ui";

const nome = (id: string) => EQUIPE.find((e) => e.id === id)?.nome.split(" ")[0] || id;

function situacao(p: EstadoPlantao) {
  if (p.estado === "aguardando")
    return p.oferecidoA.length > 1
      ? `Oferecido a todas: assumir até ${hhmm(p.prazo!)}`
      : `Oferecido à ${nome(p.oferecidoA[0])}: assumir até ${hhmm(p.prazo!)}`;
  if (p.estado === "assumido") return `${nome(p.responsavel!)} assumiu: chamar até ${hhmm(p.prazo!)}`;
  if (p.estado === "atendido") return `${nome(p.responsavel!)} chamou no prazo`;
  return "Todas tentaram: topo da fila da manhã";
}

export function Plantao({ leads, assumir, abrir }: { leads: Lead[]; assumir: (leadId: string, sdrId: string) => void; abrir: (id: string) => void }) {
  const itens = plantao(leads);
  const agora = periodo(REGUA.agora);
  const fora = REGUA.foraDoHorario;
  return (
    <section className="panel rn-painel rn-plantao" aria-label="Plantão fora do horário" data-testid="plantao">
      <div className="panel-head">
        <div>
          <h2>
            <MoonStar size={17} /> Plantão fora do horário
          </h2>
          <p>
            Depois das {REGUA.expediente?.fim ?? 17}h, quem chega é oferecido às SDRs: assumir em {fora?.assumirMin ?? 3} min e chamar em{" "}
            {fora?.contatoMin ?? 2} min. Sem isso, vai para a próxima SDR com folga. Na janela de silêncio, espera o expediente.
          </p>
        </div>
        <Pill tone={agora === "plantao" ? "amber" : agora === "silencio" ? "" : "green"}>
          {agora === "plantao" ? "Plantão agora" : agora === "silencio" ? "Silêncio agora" : "Expediente agora"}
        </Pill>
      </div>
      {itens.length ? (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Lead</th>
                <th>Situação</th>
                <th>Tempo</th>
                <th>Caminho</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {itens.map((p) => (
                <tr key={p.lead.id} data-testid={`plantao-${p.lead.id}`} data-estado={p.estado}>
                  <td>
                    <b>{p.lead.nome}</b>
                    <small>chegou às {hhmm(p.lead.created_at)}</small>
                  </td>
                  <td>{situacao(p)}</td>
                  <td>
                    {p.restanteMin !== null ? (
                      <span className={`rn-tempo ${p.restanteMin <= 1 ? "estourou" : "atencao"}`}>
                        {p.restanteMin ? `faltam ${p.restanteMin} min` : "vence agora"}
                      </span>
                    ) : p.estado === "atendido" ? (
                      <Pill tone="green">No prazo</Pill>
                    ) : (
                      <Pill tone="red">Manhã</Pill>
                    )}
                  </td>
                  <td>
                    <small>{p.passos.slice(1).map((x) => x.texto).join(" ") || "Sem redistribuição."}</small>
                  </td>
                  <td>
                    <div className="rn-acoes">
                      {p.estado === "aguardando" &&
                        p.oferecidoA.map((s) => (
                          <button key={s} className="btn primary" onClick={() => assumir(p.lead.id, s)}>
                            {nome(s)} assume
                          </button>
                        ))}
                      <button className="text-button" onClick={() => abrir(p.lead.id)}>
                        Abrir conversa
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="empty">Ninguém chegou fora do horário hoje.</p>
      )}
    </section>
  );
}
