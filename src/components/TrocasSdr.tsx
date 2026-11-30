/**
 * Troca de SDR na Prospecção (reunião de 13/11): capacidade de cada SDR, as
 * trocas automáticas, o acúmulo de antes da regra (o gestor redistribui de uma
 * vez), as que trocam amanhã e as que precisam de decisão. Nada é enviado.
 * Autor: Pedro.
 */
import { ArrowLeftRight, Undo2 } from "lucide-react";
import type { Lead } from "../modelo";
import { REGUA } from "../config";
import { capacidades, historicoTrocas, primeiroNome, trocasDevidas, NOME_MOTIVO } from "../regras/trocas";
import { Pill, data } from "./ui";

export function TrocasSdr({
  leads,
  manter,
  podeManter,
  redistribuir,
  abrir,
}: {
  leads: Lead[];
  /** Volta o lead para a SDR anterior e tira da troca automática. */
  manter: (leadId: string) => void;
  podeManter: (leadId: string) => boolean;
  redistribuir: () => void;
  abrir: (id: string) => void;
}) {
  const regra = REGUA.troca;
  const feitas = historicoTrocas(leads).sort((a, b) => b.em.localeCompare(a.em));
  const { acumulo, agendadas, decisoes } = trocasDevidas(leads);
  const cap = capacidades(leads);
  return (
    <section className="panel rn-painel rn-trocas" aria-label="Troca de SDR" data-testid="trocas-sdr">
      <div className="panel-head">
        <div>
          <h2>
            <ArrowLeftRight size={17} /> Troca de SDR
          </h2>
          <p>
            O lead vai para a outra SDR com {regra?.followupsSemResposta ?? 8} follow-ups sem resposta ou{" "}
            {regra?.diasSemContato ?? 7} dias sem chamar. Troca uma vez; na segunda vez por follow-ups, vai para o Banco.
          </p>
        </div>
      </div>
      <div className="rn-cap" aria-label="Capacidade das SDRs">
        {cap.map((c) => (
          <div key={c.sdr} className="rn-cap-linha" data-testid={`capacidade-${c.sdr}`}>
            <span>{c.nome.split(" ")[0]}</span>
            <span className="rn-barra" aria-hidden="true">
              <i style={{ width: `${Math.min(100, c.pct)}%` }} />
            </span>
            <b>
              {c.carga} de {c.capacidade}
            </b>
            <small>leads ativos</small>
          </div>
        ))}
      </div>
      {acumulo.length > 0 && (
        <div className="rn-aviso" data-testid="trocas-acumulo">
          <p>
            <b>{acumulo.length} leads</b> já estavam há mais de {regra?.diasSemContato ?? 7} dias sem chamar antes da regra
            começar. A troca automática vale daqui pra frente; esses o gestor decide de uma vez.
          </p>
          <button className="btn primary" onClick={redistribuir}>
            <ArrowLeftRight size={15} /> Redistribuir os {acumulo.length} atrasados
          </button>
        </div>
      )}
      {feitas.length ? (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Lead</th>
                <th>De → para</th>
                <th>Motivo</th>
                <th>Quando</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {feitas.map((t) => (
                <tr key={`${t.lead.id}-${t.em}-${t.para}`} data-testid={`troca-${t.lead.id}`}>
                  <td>
                    <button className="text-button" onClick={() => abrir(t.lead.id)}>
                      {t.lead.nome}
                    </button>
                  </td>
                  <td>{t.banco ? `${primeiroNome(t.de)} → Banco` : `${primeiroNome(t.de)} → ${primeiroNome(t.para!)}`}</td>
                  <td>
                    {t.quantidade} {NOME_MOTIVO[t.motivo]}
                  </td>
                  <td>{data(t.em, true)}</td>
                  <td>
                    {!t.banco && t.lead.sdr_id === t.para && podeManter(t.lead.id) && (
                      <button className="btn subtle" onClick={() => manter(t.lead.id)}>
                        <Undo2 size={14} /> Manter com a {primeiroNome(t.de)}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="empty">Nenhuma troca até agora.</p>
      )}
      {agendadas.length > 0 && (
        <p className="rn-nota" data-testid="trocas-amanha">
          <Pill tone="amber">Amanhã</Pill> {agendadas.length} {agendadas.length === 1 ? "lead troca" : "leads trocam"} de SDR:{" "}
          {agendadas.map((a) => a.lead.nome).join(", ")}.
        </p>
      )}
      {decisoes.length > 0 && (
        <p className="rn-nota" data-testid="trocas-decisao">
          <Pill tone="red">Decidir</Pill> {decisoes.map((d) => `${d.lead.nome} (${d.dias} dias sem chamar, já trocou uma vez)`).join(", ")}.
        </p>
      )}
    </section>
  );
}
