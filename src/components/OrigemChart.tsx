import { useMemo, useState, type CSSProperties } from "react";
import type { Lead } from "../modelo";
import { useEmCena } from "./useEmCena";
import "./verdelo-charts.css";

/** Cada lead conta uma vez; origens novas ou vazias continuam representadas. */
export function agregarOrigens(base: Pick<Lead, "origem">[]) {
  const contagem = new Map<string, number>();
  for (const lead of base) {
    const origem = lead.origem.trim() || "Origem não informada";
    contagem.set(origem, (contagem.get(origem) || 0) + 1);
  }
  return [...contagem]
    .map(([origem, total]) => ({ origem, total }))
    .sort(
      (a, b) => b.total - a.total || a.origem.localeCompare(b.origem, "pt-BR"),
    );
}

export function OrigemChart({ base }: { base: Lead[] }) {
  const { ref, entrou } = useEmCena<HTMLElement>();
  const dados = useMemo(() => agregarOrigens(base), [base]);
  const [fixada, setFixada] = useState<string | null>(null);
  const [sobre, setSobre] = useState<string | null>(null);
  const ativa = dados.find((d) => d.origem === (sobre || fixada));
  const total = base.length;
  const raio = 72;
  const volta = 2 * Math.PI * raio;
  let percorrido = 0;
  const arcos = dados.map((d, i) => {
    const tamanho = total ? (d.total / total) * volta : 0;
    const segmento = { ...d, i, inicio: percorrido, tamanho };
    percorrido += tamanho;
    return segmento;
  });
  const selecionar = (origem: string) =>
    setFixada((anterior) => (anterior === origem ? null : origem));
  return (
    <section
      className="panel vc-origins"
      ref={ref}
      aria-label="Distribuição dos leads por origem"
    >
      <div className="panel-head">
        <div>
          <h2>De onde vêm os leads</h2>
          <p>Mesmos leads dos filtros do painel.</p>
        </div>
      </div>
      <div className="vc-origins-body">
        <div className="vc-donut-wrap">
          <svg
            className="vc-donut"
            viewBox="0 0 180 180"
            role="img"
            aria-label={`${total} leads distribuídos em ${dados.length} origens. Valores na legenda.`}
          >
            <circle className="vc-donut-track" cx="90" cy="90" r={raio} />
            {arcos.map((d) => (
              <circle
                key={d.origem}
                className={`vc-donut-arc ${ativa && ativa.origem !== d.origem ? "is-dimmed" : ""} ${ativa?.origem === d.origem ? "is-active" : ""}`}
                cx="90"
                cy="90"
                r={raio}
                stroke={`var(--vc-origin-${d.i % 12})`}
                strokeDasharray={entrou ? `${Math.max(0, d.tamanho - (dados.length > 1 ? 3 : 0))} ${volta - Math.max(0, d.tamanho - (dados.length > 1 ? 3 : 0))}` : `0 ${volta}`}
                strokeDashoffset={-d.inicio}
                transform="rotate(-90 90 90)"
                aria-hidden="true"
                onPointerEnter={() => setSobre(d.origem)}
                onPointerLeave={() => setSobre(null)}
                onClick={() => selecionar(d.origem)}
              />
            ))}
          </svg>
          <div className="vc-donut-center" aria-hidden="true">
            <strong>{total}</strong>
            <span>leads no recorte</span>
          </div>
        </div>
        {dados.length ? (
          <ul className="vc-origin-list" aria-label="Origens dos leads">
            {dados.map((d, i) => (
              <li key={d.origem}>
                <button
                  type="button"
                  className={ativa?.origem === d.origem ? "is-active" : ""}
                  aria-pressed={fixada === d.origem}
                  aria-label={`${d.origem}: ${d.total} ${d.total === 1 ? "lead" : "leads"}, ${((d.total / total) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%. Destacar no anel`}
                  onPointerEnter={() => setSobre(d.origem)}
                  onPointerLeave={() => setSobre(null)}
                  onFocus={() => setSobre(d.origem)}
                  onBlur={() => setSobre(null)}
                  onClick={() => selecionar(d.origem)}
                  style={
                    {
                      "--vc-origin-color": `var(--vc-origin-${i % 12})`,
                    } as CSSProperties
                  }
                >
                  <i aria-hidden="true" />
                  <span>{d.origem}</span>
                  <strong>{d.total}</strong>
                  <small>
                    {((d.total / total) * 100).toLocaleString("pt-BR", {
                      maximumFractionDigits: 0,
                    })}
                    %
                  </small>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="vc-origin-empty">
            Nenhum lead neste recorte. Ajuste os filtros para ver as origens.
          </p>
        )}
      </div>
      <p className="vc-origin-insight" aria-live="polite">
        {ativa ? (
          <>
            <b>{ativa.origem}</b> representa{" "}
            {((ativa.total / total) * 100).toLocaleString("pt-BR", {
              maximumFractionDigits: 1,
            })}
            % dos leads no recorte.
          </>
        ) : dados.length ? (
          "Selecione uma origem para destacar sua participação."
        ) : (
          "O anel será preenchido quando houver leads."
        )}
      </p>
    </section>
  );
}
