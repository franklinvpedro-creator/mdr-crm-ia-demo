/**
 * Aba Social Seller (reunião de 13/11, item 11): o dia da Social Seller no
 * mesmo formato das telas da SDR. Meta do dia, funil do Direct (abordados,
 * responderam, em conversa, com a SDR, call marcada), conversas paradas, quem
 * passou para a SDR e o ritmo da semana. Quem preenche o formulário pelo link
 * dela vira lead da SDR, e a SDR marca a call. O Direct não entra sozinho no
 * CRM: a Social Seller registra o que aconteceu. Pessoa e números fictícios.
 * Autor: Pedro.
 */
import { useState } from "react";
import { AlertCircle, ArrowRight, Check, MessageCircle, Send } from "lucide-react";
import type { Lead } from "../modelo";
import { EQUIPE, REGUA, nomeEtapa } from "../config";
import type { Script } from "../regras/scripts";
import * as SS from "../regras/social-seller";
import { textoHorario } from "../regras/agenda-crm";
import { SocialSeller } from "./SocialSeller";
import { Pill, data } from "./ui";

const pct = (n: number | null) => (n === null ? "sem dado" : `${n}%`);
const primeiroNome = (id?: string) => EQUIPE.find((e) => e.id === id)?.nome.split(" ")[0] || "SDR";
const NOME_TIPO: Record<SS.TipoAbordagem, string> = Object.fromEntries(SS.TIPOS_ABORDAGEM.map((t) => [t.id, t.nome])) as Record<SS.TipoAbordagem, string>;
const VISIVEIS = 4;
const MAX_ABERTOS = 30;
const diaCurto = (d: string) =>
  new Date(`${d}T12:00:00-03:00`).toLocaleDateString("pt-BR", { timeZone: "America/Fortaleza", weekday: "short", day: "2-digit", month: "2-digit" }).replace(".", "");
const parado = (h: number) => (h < 48 ? `parado há ${h} h` : `parado há ${Math.floor(h / 24)} d`);

export function TelaSocialSeller({
  leads,
  scripts,
  abordagens,
  registrar,
  avancar,
  passar,
  criarScript,
  abrir,
}: {
  leads: Lead[];
  scripts: Script[];
  abordagens: SS.Abordagem[];
  registrar: (a: SS.Abordagem) => void;
  avancar: (a: SS.Abordagem, para: "respondeu" | "conversa") => void;
  passar: (a: SS.Abordagem) => void;
  criarScript: () => void;
  abrir: (id: string) => void;
}) {
  const r = SS.resumoSocialSeller(abordagens, leads, scripts);
  const funil = SS.funilSocial(abordagens, leads);
  const [abertas, setAbertas] = useState<Set<string>>(() => new Set());
  const coluna = (id: SS.ResultadoFinal) => funil.find((c) => c.id === id)!;
  const paradosResp = coluna("respondeu").cards.filter((c) => c.paradoHoras !== null).length;
  const paradosConv = coluna("conversa").cards.filter((c) => c.paradoHoras !== null).length;
  const passados = [...coluna("call").cards, ...coluna("lead").cards];
  // Ritmo esperado no expediente (meta do dia distribuída das 8h às 17h).
  const ini = REGUA.metasDia?.inicioExpediente ?? 8,
    fim = REGUA.metasDia?.fimExpediente ?? 17;
  const hora = new Date(new Date(REGUA.agora).getTime() - 3 * 3600000).getUTCHours() + new Date(REGUA.agora).getUTCMinutes() / 60;
  const esperado = Math.round(r.metaDia * Math.max(0, Math.min(1, (hora - ini) / (fim - ini))));
  const noRitmo = r.hoje >= esperado;
  const maxDia = Math.max(r.metaDia, ...r.porDia.map((d) => d.n));

  return (
    <div className="pp rn-ss" data-testid="tela-social-seller">
      <div className="page-heading">
        <div>
          <h1>Social Seller</h1>
          <p className="muted">
            O dia da {SS.SOCIAL_SELLER.nome.split(" ")[0]} no Instagram: abordagens, respostas e conversas no Direct, e quem passou para a SDR marcar a call.
          </p>
        </div>
        <div className="heading-actions">
          <span className="pp-feito">
            Hoje: <b>{r.hoje}</b> de {r.metaDia}
          </span>
        </div>
      </div>

      <div className="pp-metas" aria-label="Meta do dia" data-testid="social-meta">
        <div className="pp-meta">
          <span
            className="vd-capsula"
            role="img"
            aria-label={`${r.hoje} de ${r.metaDia} abordagens`}
            style={{ ["--vd-nivel" as string]: `${Math.max(6, Math.min(100, (100 * r.hoje) / Math.max(1, r.metaDia)))}%` }}
          >
            <i />
          </span>
          <span className="avatar gold">{SS.SOCIAL_SELLER.iniciais}</span>
          <div>
            <b>{SS.SOCIAL_SELLER.nome.split(" ")[0]}</b>
            <span>
              {r.hoje} de {r.metaDia} abordagens hoje. {r.hoje >= r.metaDia ? "Meta do dia batida." : `Faltam ${r.metaDia - r.hoje} para a meta.`}
            </span>
            <span className="pp-bar" aria-hidden="true">
              <i style={{ width: `${Math.min(100, (100 * r.hoje) / Math.max(1, r.metaDia))}%` }} />
            </span>
          </div>
          <small className={noRitmo ? "ok" : ""}>{noRitmo ? "No ritmo" : `Ritmo: ${esperado} até agora`}</small>
        </div>
        <div className="pp-meta">
          <div>
            <b>Semana</b>
            <span>
              {r.semana} abordagens, {pct(r.pctRespostas)} de resposta (meta {SS.METAS_SOCIAL.respostasPct}%), {r.leads} {r.leads === 1 ? "lead" : "leads"} (meta{" "}
              {SS.METAS_SOCIAL.leadsSemana}) e {r.calls} {r.calls === 1 ? "call marcada" : "calls marcadas"} pelas SDRs.
            </span>
          </div>
          <small className={r.leads >= SS.METAS_SOCIAL.leadsSemana ? "ok" : ""}>Bônus a definir</small>
        </div>
      </div>
      <p className="pp-sim">
        <AlertCircle size={15} /> O Direct não entra sozinho no CRM: a {SS.SOCIAL_SELLER.nome.split(" ")[0]} registra cada abordagem e o que aconteceu. Quem preenche o
        formulário pelo link dela (ref={SS.refDoSocial()}) vira lead da SDR, e a SDR marca a call. Metas em proposta.
      </p>
      {paradosResp + paradosConv > 0 && (
        <div className="rn-aviso" data-testid="social-parados">
          <p>
            {paradosResp + paradosConv} perfis sem movimento há mais de 24 h no Direct: {paradosResp} responderam e {paradosConv} estão em conversa. Retomar quem já
            respondeu custa menos que abrir perfil novo.
          </p>
        </div>
      )}

      <section className="panel" data-testid="social-funil">
        <div className="panel-head">
          <div>
            <h2>Funil do Direct</h2>
            <p>Abordagens dos últimos 7 dias. A {SS.SOCIAL_SELLER.nome.split(" ")[0]} registra cada passo; lead e call vêm do CRM.</p>
          </div>
        </div>
        <div className="rn-ss-funil">
          {funil.map((c) => {
            const aberta = abertas.has(c.id);
            const visiveis = c.cards.slice(0, aberta ? MAX_ABERTOS : VISIVEIS);
            return (
              <div key={c.id} className="rn-ss-coluna" data-testid={`social-coluna-${c.id}`}>
                <div className="rn-ss-coluna-topo">
                  <b>{c.nome}</b>
                  <span className="counter">{c.cards.length}</span>
                </div>
                <small className="muted">{c.detalhe}</small>
                <ul>
                  {visiveis.map((x) => (
                    <li key={x.a.id} data-testid={`social-card-${x.a.id}`}>
                      <span className="rn-ss-quem">
                        <b>{x.lead?.nome || x.nome}</b>
                        <small>
                          @{x.a.perfil} · {x.lead?.especialidade || x.area}
                        </small>
                        <small>
                          {NOME_TIPO[x.a.tipo]}
                          {x.a.tipo === "direct" ? (x.a.aquecida ? ", aqueceu antes" : ", sem aquecer") : ""} · {data(x.a.atualizada_em || x.a.em)}
                        </small>
                      </span>
                      {x.paradoHoras !== null && <Pill tone="amber">{parado(x.paradoHoras)}</Pill>}
                      {c.id === "sem_resposta" && (
                        <button className="btn pp-b" onClick={() => avancar(x.a, "respondeu")}>
                          <MessageCircle size={14} /> Respondeu
                        </button>
                      )}
                      {c.id === "respondeu" && (
                        <button className="btn pp-b" onClick={() => avancar(x.a, "conversa")}>
                          <ArrowRight size={14} /> Virou conversa
                        </button>
                      )}
                      {c.id === "conversa" && (
                        <button className="btn pp-b primary" onClick={() => passar(x.a)} title="O médico preencheu o formulário pelo link da Social Seller (simulação)">
                          <Send size={14} /> Simular formulário
                        </button>
                      )}
                      {c.id === "lead" && x.lead && (
                        <span className="rn-ss-crm">
                          Com a {primeiroNome(x.lead.sdr_id)} · {nomeEtapa(x.lead.etapa)}
                          <button className="text-button" onClick={() => abrir(x.lead!.id)}>
                            Abrir no CRM
                          </button>
                        </span>
                      )}
                      {c.id === "call" && x.lead && (
                        <span className="rn-ss-crm">
                          <Check size={13} /> {x.lead.calls[0] ? textoHorario(x.lead.calls.at(-1)!.inicio) : "Call marcada"}
                          <button className="text-button" onClick={() => abrir(x.lead!.id)}>
                            Abrir no CRM
                          </button>
                        </span>
                      )}
                    </li>
                  ))}
                  {!c.cards.length && <li className="rn-ss-vazio">Ninguém aqui ainda.</li>}
                </ul>
                {c.cards.length > VISIVEIS && (
                  <button
                    className="text-button"
                    onClick={() =>
                      setAbertas((s) => {
                        const n = new Set(s);
                        if (n.has(c.id)) n.delete(c.id);
                        else n.add(c.id);
                        return n;
                      })
                    }
                  >
                    {aberta ? "Mostrar menos" : `Ver mais ${Math.min(MAX_ABERTOS, c.cards.length) - VISIVEIS}`}
                    {aberta && c.cards.length > MAX_ABERTOS ? ` (e outros ${c.cards.length - MAX_ABERTOS})` : ""}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="panel" data-testid="social-passagens">
        <div className="panel-head">
          <div>
            <h2>Passou para a SDR</h2>
            <p>Quem preencheu o formulário pelo link da Social Seller. A SDR faz o contato, colhe o BANT e marca a call.</p>
          </div>
          <Pill>{passados.length}</Pill>
        </div>
        {passados.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Perfil</th>
                  <th>Lead</th>
                  <th>SDR</th>
                  <th>Etapa</th>
                  <th>Call</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {passados.map((x) => (
                  <tr key={x.a.id} data-testid={`social-passou-${x.a.id}`}>
                    <td>@{x.a.perfil}</td>
                    <td>{x.lead?.nome}</td>
                    <td>{primeiroNome(x.lead?.sdr_id)}</td>
                    <td>{x.lead ? nomeEtapa(x.lead.etapa) : ""}</td>
                    <td>{x.lead?.calls.length ? textoHorario(x.lead.calls.at(-1)!.inicio) : "Ainda não"}</td>
                    <td>
                      {x.lead && (
                        <button className="text-button" onClick={() => abrir(x.lead!.id)}>
                          Abrir no CRM
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="rn-nota">Ninguém passou para a SDR nesta semana.</p>
        )}
      </section>

      <section className="panel" data-testid="social-ritmo">
        <div className="panel-head">
          <div>
            <h2>Ritmo da semana</h2>
            <p>
              Abordagens por dia contra a meta proposta de {r.metaDia}. Dias úteis na meta: {r.diasNaMeta} de {r.diasUteis}.
            </p>
          </div>
        </div>
        <div className="rn-cap">
          {r.porDia.map((d) => (
            <div key={d.dia} className="rn-cap-linha">
              <span>{diaCurto(d.dia)}</span>
              <span className="rn-barra" aria-hidden="true">
                <i style={{ width: `${Math.round((100 * d.n) / maxDia)}%` }} />
              </span>
              <b>{d.n}</b>
              <small>{d.n >= r.metaDia ? "na meta" : d.n ? `faltaram ${r.metaDia - d.n}` : "sem abordagem"}</small>
            </div>
          ))}
        </div>
      </section>

      <SocialSeller leads={leads} scripts={scripts} abordagens={abordagens} registrar={registrar} criarScript={criarScript} abrir={abrir} resumo={false} />
    </div>
  );
}
