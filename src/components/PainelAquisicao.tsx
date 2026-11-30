/**
 * Aquisição no Painel: leads, calls e vendas por origem e a fila de eventos
 * pro Meta (simulação da API de Conversões). Nada é enviado.
 * Autor: Pedro.
 */
import type { ReactNode } from "react";
import type { Lead } from "../modelo";
import { eventosMeta, porOrigem, type TipoEventoMeta } from "../regras/origem";
import { porCampanha, resultadoPorPost, semCampanha } from "../regras/aquisicao";
import { Pill, data, moeda } from "./ui";
import { alertasSemResposta, tempoEspera } from "../regras/resposta5min";

const TIPOS: TipoEventoMeta[] = ["Qualificado", "Call marcada", "Venda"];

export function PainelAquisicao({ leads, extra }: { leads: Lead[]; extra?: ReactNode }) {
  const ev = eventosMeta(leads);
  const origens = porOrigem(leads);
  return (
    <div className="au-painel" data-testid="painel-aquisicao">
      {extra}
      <AlertasNovos leads={leads} />
      <section className="panel full-panel">
        <div className="panel-head">
          <div>
            <h2>Origem dos leads</h2>
            <p>Tráfego e orgânico separados. Origem antiga sem correspondência aparece como “Revisar origem”.</p>
          </div>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Origem</th>
                <th className="au-num">Leads</th>
                <th className="au-num">Com call</th>
                <th className="au-num">Vendas</th>
              </tr>
            </thead>
            <tbody>
              {origens.map((o) => (
                <tr key={o.origem}>
                  <td>{o.origem === "Revisar origem" ? <Pill tone="amber">Revisar origem</Pill> : o.origem}</td>
                  <td className="numeric">{o.leads}</td>
                  <td className="numeric">{o.calls}</td>
                  <td className="numeric">{o.vendas}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="panel full-panel" data-testid="por-campanha">
        <div className="panel-head">
          <div>
            <h2>Campanha e conteúdo</h2>
            <p>
              UTM, anúncio ou código do link de cada lead. {semCampanha(leads)} leads chegaram sem campanha registrada: na versão real, a captura
              automática da UTM resolve.
            </p>
          </div>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Origem</th>
                <th>Campanha</th>
                <th>Conteúdo</th>
                <th className="au-num">Leads</th>
                <th className="au-num">Com call</th>
                <th className="au-num">Vendas</th>
              </tr>
            </thead>
            <tbody>
              {porCampanha(leads).map((c) => (
                <tr key={`${c.origem}|${c.campanha}|${c.conteudo}`}>
                  <td>{c.origem}</td>
                  <td>
                    {c.campanha} {c.melhor && <Pill tone="green">Melhor resultado</Pill>}
                  </td>
                  <td>{c.conteudo}</td>
                  <td className="numeric">{c.leads}</td>
                  <td className="numeric">{c.calls}</td>
                  <td className="numeric">{c.vendas}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="panel full-panel" data-testid="por-publicacao">
        <div className="panel-head">
          <div>
            <h2>Publicações com melhor resultado</h2>
            <p>Comentários são o total de cada publicação. Leads, calls e vendas consideram somente o recorte selecionado no topo.</p>
          </div>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Publicação</th>
                <th className="au-num">Comentários</th>
                <th className="au-num">Viraram lead</th>
                <th className="au-num">Com call</th>
                <th className="au-num">Vendas</th>
              </tr>
            </thead>
            <tbody>
              {resultadoPorPost(leads).map((p) => (
                <tr key={p.id} data-testid={`publicacao-${p.id}`}>
                  <td>
                    <b>{p.titulo}</b>
                    <small>
                      {{ post: "Post", reel: "Reel", anuncio: "Anúncio", live: "Live" }[p.tipo] || p.tipo}, {data(p.em)}
                    </small>
                  </td>
                  <td className="numeric">{p.comentarios}</td>
                  <td className="numeric">{p.leads}</td>
                  <td className="numeric">{p.calls}</td>
                  <td className="numeric">{p.vendas}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="panel full-panel" data-testid="eventos-meta">
        <div className="panel-head">
          <div>
            <h2>Eventos pro Meta</h2>
            <p>Só leads de Tráfego. Um evento por tipo e lead. Na versão real, sai pela API de Conversões.</p>
          </div>
          <Pill>{ev.length} prontos pra enviar (simulação)</Pill>
        </div>
        <div className="au-cards">
          {TIPOS.map((t) => (
            <div key={t} className="au-card">
              <span>{t}</span>
              <strong>{ev.filter((e) => e.tipo === t).length}</strong>
            </div>
          ))}
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Lead</th>
                <th>Evento</th>
                <th>Quando</th>
                <th>Campanha ou anúncio</th>
                <th className="au-num">Valor</th>
                <th>Situação</th>
              </tr>
            </thead>
            <tbody>
              {ev.map((e) => (
                <tr key={e.id}>
                  <td>{e.nome}</td>
                  <td>
                    {e.tipo} <small>{e.evento}</small>
                  </td>
                  <td>{data(e.em)}</td>
                  <td>{e.utm?.campaign || e.ad_id || e.sub_origem || "Sem campanha"}</td>
                  <td className="numeric">{e.valor !== undefined ? moeda(e.valor) : ""}</td>
                  <td>
                    <Pill tone="green">Pronto pra enviar</Pill>
                  </td>
                </tr>
              ))}
              {!ev.length && (
                <tr>
                  <td colSpan={6}>Nenhum lead de Tráfego avançou de etapa no recorte.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

/** Alerta do gestor: lead novo há mais de 5 minutos sem mensagem da SDR. */
function AlertasNovos({ leads }: { leads: Lead[] }) {
  const al = alertasSemResposta(leads);
  return (
    <section className="panel full-panel" data-testid="alertas-5min">
      <div className="panel-head">
        <div>
          <h2>Leads novos sem resposta</h2>
          <p>Mais de 5 minutos sem mensagem da SDR. O primeiro contato rápido é o que mais agenda.</p>
        </div>
        <Pill tone={al.length ? "amber" : "green"}>{al.length ? `${al.length} esperando` : "Todos respondidos"}</Pill>
      </div>
      {al.length ? (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Lead</th>
                <th>SDR</th>
                <th>Origem</th>
                <th className="au-num">Esperando</th>
              </tr>
            </thead>
            <tbody>
              {al.map((a) => (
                <tr key={a.lead.id}>
                  <td>{a.lead.nome}</td>
                  <td>{a.sdr}</td>
                  <td>{a.lead.origem}</td>
                  <td className="numeric">{tempoEspera(a.minutos)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty">Nenhum lead novo esperando.</div>
      )}
    </section>
  );
}
