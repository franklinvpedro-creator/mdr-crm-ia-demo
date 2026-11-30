/**
 * Base parada, dentro da Prospecção: segmentos para reabrir conversa, disparo
 * simulado pelo WhatsApp oficial (opt-in, template aprovado, 1 por dia) e
 * tarefas criadas pelo clique no e-mail. Nada é enviado.
 * Autor: Pedro.
 */
import { useState } from "react";
import { MailOpen, Send } from "lucide-react";
import type { Lead } from "../modelo";
import { REGUA } from "../config";
import * as R from "../regras/reativacao";
import { Pill, data } from "./ui";

const SEGS: R.Segmento[] = ["no_show", "perdido", "sem_resposta", "follow_up_parado"];

export function BaseParada({
  leads,
  abrirComTexto,
  avisar,
}: {
  leads: Lead[];
  abrirComTexto: (id: string, texto: string) => void;
  avisar: (t: string, erro?: boolean) => void;
}) {
  const [seg, setSeg] = useState<R.Segmento>("perdido");
  const [enviados, setEnviados] = useState<{ lead_id: string; em: string }[]>([]);
  const grupos = R.segmentos(leads);
  const linhas = R.planejarDisparo(leads, seg, enviados);
  const prontas = linhas.filter((l) => l.situacao === "pronto (simulação)");
  const tarefas = R.tarefasDeClique(leads);
  const t = R.TEMPLATES.find((x) => x.segmento === seg);
  return (
    <section className="panel au-base" aria-label="Base parada" data-testid="base-parada">
      <div className="panel-head">
        <div>
          <h2>Base parada</h2>
          <p>Reabrir conversa pelo WhatsApp oficial: só com opt-in e template aprovado, no máximo 1 por dia e fora do horário de silêncio.</p>
        </div>
      </div>
      <div className="sc-seg" role="radiogroup" aria-label="Segmento">
        {SEGS.map((s) => (
          <button key={s} role="radio" aria-checked={seg === s} className={seg === s ? "on" : ""} onClick={() => setSeg(s)}>
            {R.NOME_SEGMENTO[s]} ({grupos[s].length})
          </button>
        ))}
      </div>
      <p className="au-aviso">
        Template: <b>{t?.nome || "nenhum"}</b>{" "}
        {t && <Pill tone={t.status === "aprovado" ? "green" : "amber"}>{t.status}</Pill>}
      </p>
      {linhas.length ? (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Lead</th>
                <th>Reabertura personalizada (a SDR usa na conversa)</th>
                <th>Disparo</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {linhas.map((l) => (
                <tr key={l.lead.id} data-testid={`base-${l.lead.id}`}>
                  <td>
                    <b>{l.lead.nome}</b>
                    <small>{l.lead.motivo_perda ? `Motivo: ${l.lead.motivo_perda}` : l.lead.origem}</small>
                  </td>
                  <td className="au-texto">{R.reaberturaPersonalizada(l.lead)}</td>
                  <td>
                    <Pill tone={l.situacao === "pronto (simulação)" ? "green" : "amber"}>{l.situacao}</Pill>
                  </td>
                  <td>
                    <button className="text-button" onClick={() => abrirComTexto(l.lead.id, R.reaberturaPersonalizada(l.lead))}>
                      Abrir conversa
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty">Ninguém neste segmento.</div>
      )}
      <div className="au-rodape">
        <button
          className="btn primary"
          disabled={!prontas.length}
          onClick={() => {
            setEnviados([...enviados, ...prontas.map((p) => ({ lead_id: p.lead.id, em: REGUA.agora }))]);
            avisar(`${prontas.length} ${prontas.length === 1 ? "mensagem programada" : "mensagens programadas"} com o template (simulação). Nada foi enviado.`);
          }}
        >
          <Send size={15} /> Disparar {prontas.length} (simulação)
        </button>
        <span className="sc-mini">Na versão real, sai pela API oficial do WhatsApp com o template aprovado pela Meta.</span>
      </div>
      <h3 className="au-sub">
        <MailOpen size={16} /> Clicou no e-mail
      </h3>
      {tarefas.length ? (
        <ul className="au-lista" data-testid="tarefas-email">
          {tarefas.map((x) => (
            <li key={x.id}>
              <span>
                <b>{x.lead.nome}</b>
                <small>
                  Clicou em “{x.campanha}” {data(x.em)}. Tarefa de {x.sdr}.
                </small>
              </span>
              <button className="text-button" onClick={() => abrirComTexto(x.lead.id, x.mensagem)}>
                Abrir com a mensagem pronta
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="empty">Nenhum clique novo.</div>
      )}
    </section>
  );
}
