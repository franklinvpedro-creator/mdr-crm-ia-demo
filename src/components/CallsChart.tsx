import { useMemo, useState, type CSSProperties } from "react";
import type { Lead, Call } from "../modelo";
import { useEmCena } from "./useEmCena";
import "./calls-chart.css";

export const STATUS_CALLS: { id: Call["status"]; nome: string }[] = [
  { id: "realizada", nome: "Realizadas" }, { id: "agendada", nome: "Agendadas" },
  { id: "no_show", nome: "No-show" }, { id: "reagendada", nome: "Reagendadas" },
  { id: "cancelada", nome: "Canceladas" },
];
type Recorte = "todas" | "com" | "sem";
export function resumirCalls(base: Pick<Lead, "calls">[], recorte: Recorte) {
  const calls = base.flatMap(l => l.calls).filter(c => recorte === "todas" || c.decisor_confirmado === (recorte === "com"));
  const series = STATUS_CALLS.map(s => ({ ...s, n: calls.filter(c => c.status === s.id).length }));
  const realizadas = series[0].n, encerradas = realizadas + series[2].n;
  return { total: calls.length, series, encerradas, realizadas, presenca: encerradas ? realizadas / encerradas : null };
}

export function CallsChart({ base }: { base: Lead[] }) {
  const [recorte, setRecorte] = useState<Recorte>("todas");
  const [escolhida, setEscolhida] = useState<Call["status"]>("realizada");
  const r = useMemo(() => resumirCalls(base, recorte), [base, recorte]);
  const { ref, entrou } = useEmCena<HTMLElement>();
  const item = r.series.find(s => s.id === escolhida)!;
  const circunferencia = 2 * Math.PI * 66;
  return <section className="panel full-panel calls-chart" ref={ref} data-revealed={entrou}>
    <div className="panel-head">
      <div><h2>Da agenda à conversa</h2><p>Calls vinculadas aos leads do recorte. Compare a presença de quem decide.</p></div>
      <div className="sc-seg" role="group" aria-label="Presença do decisor">
        {([["todas", "Todas"], ["com", "Com decisor"], ["sem", "Sem decisor"]] as const).map(([id, label]) =>
          <button key={id} className={recorte === id ? "on" : ""} aria-pressed={recorte === id} onClick={() => setRecorte(id)}>{label}</button>)}
      </div>
    </div>
    <div className="calls-chart-body">
      <div className="calls-orbit">
        <svg viewBox="0 0 180 180" aria-hidden="true">
          <circle className="calls-orbit-track" cx="90" cy="90" r="66" />
          <circle className="calls-orbit-value" cx="90" cy="90" r="66" strokeDasharray={circunferencia} strokeDashoffset={circunferencia * (1 - (entrou ? r.presenca || 0 : 0))} />
        </svg>
        <div><strong>{r.presenca === null ? "N/D" : `${Math.round(r.presenca * 100)}%`}</strong><span>comparecimento</span></div>
        <p>{r.realizadas} realizadas de {r.encerradas} com desfecho</p>
      </div>
      <div className="calls-bars" role="group" aria-label="Distribuição por status da call">
        {r.series.map((s, i) => <button key={s.id} className={`calls-bar-row ${escolhida === s.id ? "on" : ""}`} aria-pressed={escolhida === s.id} onClick={() => setEscolhida(s.id)} style={{ "--calls-i": i, "--calls-value": r.total ? s.n / r.total : 0 } as CSSProperties}>
          <span className="calls-label">{s.nome}</span>
          <span className="calls-track" aria-hidden="true"><i className={`calls-fill calls-${s.id}`} /></span>
          <strong>{s.n}</strong><small>{r.total ? `${Math.round(s.n / r.total * 100)}%` : "—"}</small>
        </button>)}
      </div>
      <div className="calls-detail" aria-live="polite">
        <span>{item.nome}</span><strong>{item.n}</strong>
        <p>{r.total ? `${item.n} de ${r.total} calls neste recorte.` : "Nenhuma call neste recorte. Ajuste os filtros para comparar."}</p>
        <small>{recorte === "todas" ? "Com e sem decisor confirmado." : recorte === "com" ? "Presença do decisor confirmada." : "Presença do decisor não confirmada."}</small>
      </div>
    </div>
    <p className="calls-note">Comparecimento = realizadas ÷ (realizadas + no-show). Calls agendadas, canceladas e reagendadas ficam fora dessa taxa.</p>
  </section>;
}
