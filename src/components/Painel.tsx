import type { ReactNode } from "react";
import { useUiState } from "./UiSession";
import { useReducedMotion } from "./useReducedMotion";
import { diario, diasDisponiveis } from "../regras/diario";
import { ArrowRight, BadgeCheck, Target, TrendingDown, Users, Wallet } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import type { Lead } from "../modelo";
import { painel, semaforo, percentual, nomePeriodo, type Filtros } from "../regras/metricas";
import { nomeEtapa, EQUIPE, REGUA } from "../config";
import { Filters, Pill, pct, tempo, moeda } from "./ui";
import { AtividadeChart } from "./AtividadeChart";
import { OrigemChart } from "./OrigemChart";
import { CallsChart } from "./CallsChart";
import { AtividadeMapa } from "./AtividadeMapa";
import { useEmCena } from "./useEmCena";
import { RelatorioScripts } from "./RelatorioScripts";
import type { Script } from "../regras/scripts";
export function Painel({
  leads,
  filtros,
  setFiltros,
  scripts,
  abrirScript,
  operacao,
  aquisicao,
  abaInicial = "resumo",
  abrirLead,
}: {
  leads: Lead[];
  filtros: Filtros;
  setFiltros: (f: Filtros) => void;
  scripts?: Script[];
  abrirScript?: (id: string) => void;
  operacao?: ReactNode;
  aquisicao?: ReactNode;
  abaInicial?: string;
  abrirLead?: (id: string) => void;
}) {
  const [dia, setDia] = useUiState("painel.dia", REGUA.agora.slice(0, 10));
  const [aba, setAba] = useUiState("painel.aba", abaInicial);
  const reducedMotion = useReducedMotion();
  const { ref: qualidadeRef, entrou: qualidadeEmCena } = useEmCena<HTMLDivElement>(aba);
  const { ref: funilRef, entrou: funilEmCena } = useEmCena<HTMLElement>(aba);
  const diarios = diario(leads, filtros, dia);
  const p = painel(leads, filtros),
    s = p.sdrs;
  const weighted = (key: "respostaRapida", den: "respondidos") => {
    const d = s.reduce((n, x) => n + x[den], 0);
    return d ? s.reduce((n, x) => n + (x[key] || 0) * x[den], 0) / d : null;
  };
  const rules = [
    [
      "resposta",
      "1ª resposta em até 5 min",
      weighted("respostaRapida", "respondidos"),
      "Verde: pelo menos 80%",
    ],
    [
      "parados",
      `Leads parados há mais de ${REGUA.paradoHoras} h`,
      s.reduce((n, x) => n + x.parados, 0),
      "Verde: nenhum",
    ],
    [
      "followup",
      "Follow-up feito × devido",
      percentual(
        s.reduce((n, x) => n + x.followFeito, 0),
        s.reduce((n, x) => n + x.followDevido, 0),
      ),
      "Verde: 100%",
    ],
    [
      "qualificacao",
      "Lead → qualificado",
      p.leadQualPct,
      "Verde: pelo menos 40%",
    ],
    ["noshow", "No-show", p.noshowPct, "Verde: menos de 10%"],
    ["venda", "Call feita → venda", p.callVendaPct, "Verde: a partir de 30%"],
    ["motivo", "Perdas com motivo", p.perdaMotivoPct, "Verde: 100%"],
  ] as const;
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Painel de growth</h1>
          <p className="muted">
            Da primeira conversa à venda. Saiba onde o time pode avançar.
          </p>
        </div>
        <Pill tone="gold">Régua inicial · editável</Pill>
      </div>
      <Filters value={filtros} onChange={setFiltros} search count={p.base.length} total={leads.length} />
      <div className="tabbar manager-tabs" role="tablist" aria-label="Áreas do painel" onKeyDown={e => {
        const keys = ["ArrowLeft", "ArrowRight", "Home", "End"];
        if (!keys.includes(e.key)) return;
        const buttons = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
        const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
        const next = e.key === "Home" ? 0 : e.key === "End" ? buttons.length - 1 : (index + (e.key === "ArrowRight" ? 1 : -1) + buttons.length) % buttons.length;
        e.preventDefault(); buttons[next]?.focus(); buttons[next]?.click();
      }}>
        {[["resumo", "Visão geral"], ["equipe", "Equipe e perdas"], ["operacao", "Operação"], ["aquisicao", "Aquisição"]].map(([id, nome]) => (
          <button key={id} type="button" id={`painel-tab-${id}`} role="tab" tabIndex={aba === id ? 0 : -1} aria-selected={aba === id} aria-controls="painel-conteudo" className={aba === id ? "active" : ""} onClick={() => setAba(id)}>{nome}</button>
        ))}
      </div>
      <div className="summary-line dashboard-summary">
        <div>
          <span className="vd-tile" aria-hidden="true"><Users /></span>
          <strong>{p.base.length}</strong>
          <span>leads no recorte</span>
        </div>
        <div>
          <span className="vd-tile azul" aria-hidden="true"><BadgeCheck /></span>
          <strong>{p.vendas}</strong>
          <span>vendas ou sinais</span>
        </div>
        <div className="metric-featured">
          <span className="vd-tile ambar" aria-hidden="true"><Wallet /></span>
          <strong>{moeda(p.recebido)}</strong>
          <span>recebido fictício</span>
        </div>
        <div>
          <span className="vd-tile" aria-hidden="true"><Target /></span>
          <strong>{pct(p.leadQualPct)}</strong>
          <span>chegaram à qualificação</span>
        </div>
      </div>
      <div id="painel-conteudo" className="manager-content" role="tabpanel" aria-labelledby={`painel-tab-${aba}`}>
      {!p.base.length ? <div className="empty manager-empty"><h2>Nenhum lead neste recorte</h2><p>Revise a origem, a etapa ou o período. Limpar os filtros volta à base dos últimos 30 dias.</p><button className="btn" onClick={() => setFiltros({ sdr: "todos", origem: "todas", periodo: "30dias", funil: "todos", busca: "" })}>Limpar filtros</button></div> : <>
      {aba === "resumo" && <>
      <div className="vd-charts-grid">
        <AtividadeChart base={p.base} periodo={filtros.periodo} onPeriodoChange={(periodo) => setFiltros({ ...filtros, periodo })} />
        <OrigemChart base={p.base} />
      </div>
      <CallsChart base={p.base} />
      <AtividadeMapa base={p.base} periodo={filtros.periodo} />
      <section className="panel full-panel funnel-reveal" ref={funilRef} data-revealed={funilEmCena}>
        <div className="panel-head">
          <div>
            <h2>Da entrada ao caixa</h2>
            <p>
              {nomePeriodo(filtros.periodo)}{" "}
              · passagem registrada no histórico
            </p>
          </div>
          <Pill tone="amber">
            <TrendingDown size={13} />
            Quebra: {p.quebra ? nomeEtapa(p.quebra) : "sem amostra"}
          </Pill>
        </div>
        <div className="funnel">
          {p.funil.map((e, i) => (
            <div
              className={`funnel-step ${e.id === p.quebra ? "break" : ""}`}
              key={e.id}
            >
              <h3>{e.nome}</h3>
              <strong className="number">{e.entraram}</strong>
              <div className="funnel-bar">
                <i
                  style={{
                    width: `${p.base.length ? (e.entraram / p.base.length) * 100 : 0}%`,
                  }}
                />
              </div>
              <p>
                {i < 6
                  ? `${e.passaram} passaram · ${pct(e.conversao)}`
                  : "Fim do funil"}
              </p>
              <p>Mediana {tempo(e.medianaHoras)}</p>
              <small className="muted">{e.amostraTempo} saídas medidas</small>
              {e.id === p.quebra && <Pill tone="amber">Maior perda</Pill>}
            </div>
          ))}
        </div>
        <p className="live-note">
          A mediana considera permanências encerradas. Leads ainda na etapa não
          entram no tempo. A quebra exige pelo menos 3 entradas.
        </p>
      </section>
      </>}
      {aba === "equipe" && <>
      <div className="dashboard-grid">
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Rapidez e profundidade</h2>
              <p>
                Responder rápido e confirmar os fatos são tarefas diferentes.
              </p>
            </div>
          </div>
          <div className="legend">
            <span>
              <i style={{ background: "var(--primary)" }} />
              Resposta em até 5 min
            </span>
            <span>
              <i style={{ background: "var(--gold)" }} />
              BANT validado
            </span>
          </div>
          <div className="chart" ref={qualidadeRef}>
            {qualidadeEmCena && <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={s}
                barGap={8}
                margin={{ left: -15, right: 10, top: 10, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="vdBarraPainel" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="var(--vd-menta-claro, var(--primary))" />
                    <stop offset="1" stopColor="var(--vd-menta-escuro, var(--primary))" />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="var(--line)" />
                <XAxis
                  dataKey="nome"
                  tick={{ fill: "var(--muted)", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  tickFormatter={(v) => v + "%"}
                  tick={{ fill: "var(--muted)", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: "var(--vd-trilho-barra, transparent)" }}
                  contentStyle={{
                    background: "var(--vd-tooltip, var(--surface))",
                    border: "0",
                    borderRadius: 14,
                    color: "var(--vd-texto, var(--text))",
                  }}
                  formatter={(v: number) => pct(v)}
                />
                <Bar
                  dataKey="respostaRapida"
                  name="Resposta até 5 min"
                  fill="url(#vdBarraPainel)"
                  background={{ fill: "var(--vd-trilho-barra, transparent)", radius: 12 }}
                  radius={[12, 12, 12, 12]}
                  maxBarSize={40}
                  isAnimationActive={!reducedMotion}
                  animationDuration={1000}
                />
                <Bar
                  dataKey="bantPct"
                  name="BANT validado"
                  fill="var(--gold)"
                  background={{ fill: "var(--vd-trilho-barra, transparent)", radius: 12 }}
                  radius={[12, 12, 12, 12]}
                  maxBarSize={40}
                  isAnimationActive={!reducedMotion}
                  animationDuration={1000}
                  animationBegin={120}
                />
              </BarChart>
            </ResponsiveContainer>}
          </div>
        </section>
        <section className="panel">
          <div className="panel-head">
            <h2>Régua da operação</h2>
            <small className="muted">N/D = sem base</small>
          </div>
          {rules.map(([key, label, v, regra]) => {
            const color = semaforo(key, v);
            return (
              <div className="ruler-row" key={key}>
                <div>
                  {label}
                  <small>{regra}</small>
                </div>
                <Pill
                  tone={
                    {
                      verde: "green",
                      amarelo: "amber",
                      vermelho: "red",
                      neutro: "",
                    }[color]
                  }
                >
                  {key === "parados" ? v : pct(v)} ·{" "}
                  {
                    {
                      verde: "Bom",
                      amarelo: "Atenção",
                      vermelho: "Agir",
                      neutro: "N/D",
                    }[color]
                  }
                </Pill>
              </div>
            );
          })}
        </section>
      </div>
      <section className="panel full-panel">
        <div className="panel-head">
          <div>
            <h2>Diário por SDR</h2>
            <p>
              Atividade do dia; primeira resposta dos leads que entraram nele.
              Parados é a posição atual.
            </p>
          </div>
          <label className="filter">
            Dia
            <select
              aria-label="Dia do diário"
              value={dia}
              onChange={(e) => setDia(e.target.value)}
            >
              {diasDisponiveis(leads).map((d) => (
                <option key={d} value={d}>
                  {d.split("-").reverse().join("/")}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="table-scroll">
          <div className="table-scroll"><table>
            <thead>
              <tr>
                <th>SDR</th>
                <th>Mensagens</th>
                <th>Conversas ativas</th>
                <th>Ligações / atendidas</th>
                <th>1ª resposta mediana</th>
                <th>Até 5 min</th>
                <th>Follow-up feito / devido</th>
                <th>Parados &gt; {REGUA.paradoHoras} h</th>
              </tr>
            </thead>
            <tbody>
              {diarios.map((x) => (
                <tr key={x.id}>
                  <td>
                    <div className="person-cell">
                      <span className="avatar">{x.iniciais}</span>
                      {x.nome}
                    </div>
                  </td>
                  <td className="numeric">{x.mensagens}</td>
                  <td className="numeric">{x.ativas}</td>
                  <td className="numeric">
                    {x.ligacoes} / {x.atendidas}
                  </td>
                  <td className="numeric">
                    {tempo(
                      x.respostaMediana === null
                        ? null
                        : x.respostaMediana / 60,
                    )}
                  </td>
                  <td className="numeric">{pct(x.respostaRapida)}</td>
                  <td className="numeric">
                    {x.followFeito} / {x.followDevido}
                  </td>
                  <td className="numeric">{x.parados}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        </div>
      </section>
      <section className="panel full-panel">
        <div className="panel-head">
          <div>
            <h2>Qualidade para treinar o time</h2>
            <p>
              Fatos confirmados na conversa, com trechos para conferir no lead.
            </p>
          </div>
        </div>
        <div className="table-scroll"><table>
          <thead>
            <tr>
              <th>SDR</th>
              <th>BANT validado</th>
              <th>Decisor confirmado na call</th>
              <th>Requalificação tentada</th>
              <th>Próximo passo + data</th>
            </tr>
          </thead>
          <tbody>
            {s.map((x) => (
              <tr key={x.id}>
                <td>{x.nome}</td>
                <td>
                  {pct(x.bantPct)}
                  <small>
                    {x.bantN} de {x.avaliadas} análises
                  </small>
                </td>
                <td>
                  {pct(x.decisorPct)}
                  <small>{x.calls} calls na base</small>
                </td>
                <td>
                  {pct(x.requalPct)}
                  <small>{x.fora} BANT fora do critério</small>
                </td>
                <td>
                  {pct(x.proximoPct)}
                  <small>sobre {x.avaliadas} análises</small>
                </td>
              </tr>
            ))}
          </tbody>
        </table></div>
      </section>
      <section className="panel full-panel">
        <div className="panel-head">
          <div>
            <h2>A presença de quem decide</h2>
            <p>
              Comparação ilustrativa por call; o histórico de no-show permanece
              após o reagendamento.
            </p>
          </div>
        </div>
        <div className="table-scroll"><table>
          <thead>
            <tr>
              <th>Decisor na call</th>
              <th>Calls</th>
              <th>No-show / calls</th>
              <th>Reagendadas</th>
            </tr>
          </thead>
          <tbody>
            {[true, false].map((confirmado) => {
              const cs = p.base
                .flatMap((l) => l.calls)
                .filter((c) => c.decisor_confirmado === confirmado);
              return (
                <tr key={String(confirmado)}>
                  <td>
                    {confirmado ? "Presença confirmada" : "Sem confirmação"}
                  </td>
                  <td>{cs.length}</td>
                  <td>
                    {pct(
                      percentual(
                        cs.filter((c) => c.status === "no_show").length,
                        cs.length,
                      ),
                    )}
                  </td>
                  <td>{cs.filter((c) => c.call_pai).length}</td>
                </tr>
              );
            })}
          </tbody>
        </table></div>
      </section>
      <section className="panel full-panel">
        <div className="panel-head">
          <div>
            <h2>Perdas e ponto de quebra</h2>
            <p>
              Motivos confirmados pela SDR. Sugestões pendentes ficam fora desta
              conta.
            </p>
          </div>
        </div>
        {p.perdas.length ? (
          <div className="table-scroll"><table>
            <thead>
              <tr>
                <th>Lead</th>
                <th>Motivo</th>
                <th>Etapa anterior</th>
                <th>SDR</th>
                <th>Origem</th>
              </tr>
            </thead>
            <tbody>
              {p.perdas.map((x) => (
                <tr key={x.lead}>
                  <td>{abrirLead ? <button className="text-button" onClick={() => abrirLead(x.lead)}>{x.nome}</button> : x.nome}</td>
                  <td>{x.motivo}</td>
                  <td>{nomeEtapa(x.etapa)}</td>
                  <td>{EQUIPE.find((e) => e.id === x.sdr)?.nome}</td>
                  <td>{x.origem}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        ) : (
          <div className="empty">Nenhuma perda confirmada neste recorte.</div>
        )}
      </section>
      {scripts && <RelatorioScripts leads={p.base} scripts={scripts} abrirScript={abrirScript} />}
      </>}
      {aba === "resumo" && <>
      <div className="month-grid">
        {[
          {
            title: "Indicações no mês",
            items: [
              [p.mes.indicados, "Recebidas"],
              [p.mes.callsIndicados, "Viraram call"],
              [p.mes.vendasIndicados, "Viraram venda"],
            ],
          },
          {
            title: "Agendamentos no mês",
            items: [
              [p.mes.marcadas, "Marcados"],
              [p.mes.realizadas, "Realizados"],
              [p.mes.noShow, "No-show"],
            ],
          },
        ].map((g) => (
          <section className="panel" key={g.title}>
            <h2>{g.title}</h2>
            <div className="mini-flow">
              {g.items.map(([n, label], i) => (
                <div key={label}>
                  {i > 0 && (
                    <ArrowRight
                      size={14}
                      style={{
                        display: "inline",
                        marginRight: 15,
                        color: "var(--muted)",
                      }}
                    />
                  )}
                  <strong>{n}</strong>
                  <small>{label}</small>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
      <p className="live-note">
        Mês do relógio fixo: novembro/2026. Mantém SDR, origem e funil; usa
        entradas e horários de call do mês. Reagendadas: {p.mes.reagendadas}.
        No-show ÷ (realizadas + no-show).
      </p>
      </>}
      {aba === "operacao" && operacao}
      {aba === "aquisicao" && aquisicao}
      </>}
      </div>
    </>
  );
}
