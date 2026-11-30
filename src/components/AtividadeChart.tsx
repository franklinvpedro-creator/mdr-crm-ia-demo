import { useId, useMemo, useState } from "react";
import {
  Area,
  Bar,
  ComposedChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipProps,
} from "recharts";
import type { Lead } from "../modelo";
import { REGUA } from "../config";
import { useReducedMotion } from "./useReducedMotion";
import { inicioPeriodo, type Filtros } from "../regras/metricas";
import "./verdelo-charts.css";

const diaLocal = (iso: string | number) =>
  new Date(new Date(iso).getTime() - 3 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);

/** A base já vem filtrada pela mesma coorte do painel. Eventos não trazem leads de fora. */
export function agregarAtividade(
  base: Pick<Lead, "created_at" | "eventos">[],
  periodo: Filtros["periodo"],
  agora = REGUA.agora,
) {
  const inicio = new Date(inicioPeriodo(agora, periodo)).getTime();
  const fim = new Date(agora).getTime();
  const dias = new Map<
    string,
    { dia: string; rotulo: string; leads: number; contatos: number }
  >();
  // Fortaleza não adota horário de verão. Meio-dia evita ambiguidades na virada do dia.
  const primeiro = new Date(diaLocal(inicio) + "T12:00:00-03:00").getTime();
  const ultimo = new Date(diaLocal(fim) + "T12:00:00-03:00").getTime();
  for (let timestamp = primeiro; timestamp <= ultimo; timestamp += 86400000) {
    const dia = diaLocal(timestamp);
    dias.set(dia, {
      dia,
      rotulo: dia.slice(8) + "/" + dia.slice(5, 7),
      leads: 0,
      contatos: 0,
    });
  }
  for (const lead of base) {
    const entrada = new Date(lead.created_at).getTime();
    if (entrada >= inicio && entrada <= fim) {
      const ponto = dias.get(diaLocal(entrada));
      if (ponto) ponto.leads += 1;
    }
    for (const evento of lead.eventos) {
      const em = new Date(evento.em).getTime();
      if (
        em >= inicio &&
        em <= fim &&
        evento.direcao === "saida" &&
        ["mensagem", "audio", "ligacao"].includes(evento.tipo)
      ) {
        const ponto = dias.get(diaLocal(em));
        if (ponto) ponto.contatos += 1;
      }
    }
  }
  return [...dias.values()];
}

type TuboProps = {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  prefixo: string;
};

/** A geometria vem do Recharts: a água cresce durante a interpolação dos dados. */
function Tubo({ x = 0, y = 0, width = 0, height = 0, prefixo }: TuboProps) {
  if (width <= 0 || height <= 0) return null;
  const raio = Math.min(width / 2, height / 2);
  return (
    <g className="vc-tube-fill">
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        rx={raio}
        fill={`url(#${prefixo}-agua)`}
      />
      <rect
        x={x + width * 0.13}
        y={y + 1}
        width={width * 0.24}
        height={Math.max(0, height - 2)}
        rx={width / 4}
        fill={`url(#${prefixo}-reflexo)`}
      />
      {height > 4 && (
        <path
          d={`M${x + raio * 0.5},${y + raio} Q${x + width / 2},${y + 1} ${x + width - raio * 0.5},${y + raio}`}
          fill="none"
          stroke="white"
          strokeOpacity=".35"
          strokeWidth="1"
        />
      )}
    </g>
  );
}

function TuboFundo({
  x = 0,
  y = 0,
  width = 0,
  height = 0,
  prefixo,
}: TuboProps) {
  return (
    <rect
      x={x}
      y={y}
      width={width}
      height={height}
      rx={width / 2}
      fill={`url(#${prefixo}-tubo)`}
      stroke="var(--vc-tube-rim)"
      strokeWidth="1"
    />
  );
}

function DicaAtividade({ active, payload }: TooltipProps<number, string>) {
  if (!active || !payload?.length) return null;
  const dia = payload[0]?.payload?.dia as string | undefined;
  return (
    <div className="vc-tooltip">
      <b>{dia?.split("-").reverse().join("/")}</b>
      {payload.map((p) => (
        <div key={p.dataKey} className="vc-tooltip-row">
          <span>{p.name}</span>
          <strong>
            {Number(p.value || 0).toLocaleString("pt-BR", {
              maximumFractionDigits: 1,
            })}
          </strong>
        </div>
      ))}
    </div>
  );
}

export function AtividadeChart({
  base,
  periodo,
  onPeriodoChange,
}: {
  base: Lead[];
  periodo: Filtros["periodo"];
  onPeriodoChange?: (periodo: Filtros["periodo"]) => void;
}) {
  const [serie, setSerie] = useState<"leads" | "contatos">("leads");
  const reducedMotion = useReducedMotion();
  const prefixo = `vc-atividade-${useId().replace(/:/g, "")}`;
  const brutos = useMemo(
    () => agregarAtividade(base, periodo),
    [base, periodo],
  );
  // Média móvel de 7 dias: a linha que se desenha sobre as barras.
  const dados = brutos.map((d, i) => {
    const janela = brutos.slice(Math.max(0, i - 6), i + 1);
    const media = janela.reduce((n, x) => n + x[serie], 0) / janela.length;
    return { ...d, media: Math.round(media * 10) / 10 };
  });
  const totais = dados.reduce(
    (acc, d) => ({
      leads: acc.leads + d.leads,
      contatos: acc.contatos + d.contatos,
    }),
    { leads: 0, contatos: 0 },
  );
  const nome = serie === "leads" ? "Leads que entraram" : "Contatos da SDR";
  return (
    <section
      className="panel full-panel activity-panel vc-activity"
      aria-label="Atividade diária do recorte"
    >
      <div className="panel-head">
        <div>
          <h2>Entradas e conversas</h2>
          <p>Dia a dia, com os mesmos leads e filtros do painel.</p>
        </div>
        <div className="vc-chart-controls">
          {onPeriodoChange && (
            <div
              className="sc-seg vc-period"
              aria-label="Período da atividade"
            >
              <button
                type="button"
                className={periodo === "semana" ? "active" : ""}
                aria-pressed={periodo === "semana"}
                onClick={() => onPeriodoChange("semana")}
              >
                Semana
              </button>
              <button
                type="button"
                className={periodo === "30dias" ? "active" : ""}
                aria-pressed={periodo === "30dias"}
                onClick={() => onPeriodoChange("30dias")}
              >
                30 dias
              </button>
            </div>
          )}
          <div
            className="activity-switch"
            role="group"
            aria-label="Métrica do gráfico"
          >
            <button
              type="button"
              className={serie === "leads" ? "active" : ""}
              aria-pressed={serie === "leads"}
              onClick={() => setSerie("leads")}
            >
              Leads <span>{totais.leads}</span>
            </button>
            <button
              type="button"
              className={serie === "contatos" ? "active" : ""}
              aria-pressed={serie === "contatos"}
              onClick={() => setSerie("contatos")}
            >
              Contatos <span>{totais.contatos}</span>
            </button>
          </div>
        </div>
      </div>
      <div className="activity-total">
        <strong>{totais[serie]}</strong>
        <span>{nome.toLocaleLowerCase()} no recorte</span>
      </div>
      <div
        className="activity-chart vc-plot"
        aria-label={`${nome}: ${totais[serie]} no recorte. Tabela de valores abaixo.`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            key={`${serie}-${periodo}`}
            data={dados}
            accessibilityLayer
            margin={{ top: 18, right: 10, bottom: 2, left: -28 }}
            barCategoryGap={periodo === "semana" ? "34%" : "19%"}
          >
            <defs>
              <linearGradient
                id={`${prefixo}-agua`}
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="0" stopColor="var(--vc-data-top)" />
                <stop offset="0.4" stopColor="var(--vc-data)" />
                <stop offset="1" stopColor="var(--vc-data-bottom)" />
              </linearGradient>
              <linearGradient
                id={`${prefixo}-reflexo`}
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="0" stopColor="white" stopOpacity=".4" />
                <stop offset="1" stopColor="white" stopOpacity=".04" />
              </linearGradient>
              <linearGradient
                id={`${prefixo}-tubo`}
                x1="0"
                y1="0"
                x2="1"
                y2="0"
              >
                <stop offset="0" stopColor="var(--vc-tube)" stopOpacity=".6" />
                <stop offset=".2" stopColor="var(--vc-tube)" />
                <stop
                  offset=".55"
                  stopColor="var(--vc-tube)"
                  stopOpacity=".25"
                />
                <stop offset="1" stopColor="var(--vc-tube)" stopOpacity=".7" />
              </linearGradient>
              <linearGradient
                id={`${prefixo}-area`}
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="0" stopColor="var(--vc-data)" stopOpacity=".18" />
                <stop offset="1" stopColor="var(--vc-data)" stopOpacity="0" />
              </linearGradient>
            </defs>
            <CartesianGrid
              vertical={false}
              stroke="var(--vc-grid)"
              strokeDasharray="3 6"
            />
            <XAxis
              dataKey="rotulo"
              axisLine={false}
              tickLine={false}
              minTickGap={32}
              tickMargin={12}
              tick={{
                fill: "var(--vc-muted)",
                fontSize: 11,
                fontFamily: "Urbanist, sans-serif",
              }}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              allowDecimals={false}
              tick={{
                fill: "var(--vc-muted)",
                fontSize: 11,
                fontFamily: "Urbanist, sans-serif",
              }}
            />
            <Tooltip
              cursor={{
                stroke: "var(--vc-muted)",
                strokeWidth: 1,
                strokeDasharray: "3 4",
              }}
              content={<DicaAtividade />}
              isAnimationActive={!reducedMotion}
              animationDuration={160}
            />
            <Bar
              dataKey={serie}
              name={nome}
              fill="var(--vc-data)"
              shape={<Tubo prefixo={prefixo} />}
              background={<TuboFundo prefixo={prefixo} />}
              maxBarSize={periodo === "semana" ? 28 : 15}
              isAnimationActive={!reducedMotion}
              animationDuration={950}
              animationEasing="ease-out"
            />
            <Area
              type="monotone"
              dataKey="media"
              name="Média de 7 dias"
              stroke="var(--vc-curve)"
              strokeWidth={2}
              fill={`url(#${prefixo}-area)`}
              dot={false}
              activeDot={{
                r: 4,
                fill: "var(--surface)",
                stroke: "var(--vc-curve)",
                strokeWidth: 2,
              }}
              isAnimationActive={!reducedMotion}
              animationDuration={1100}
              animationEasing="ease-out"
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <div className="vc-chart-key" aria-label="Legenda do gráfico">
        <span>
          <i className="vc-key-bar" />
          {serie === "leads" ? "Entradas por dia" : "Contatos por dia"}
        </span>
        <span>
          <i className="vc-key-line" />
          Média móvel de 7 dias
        </span>
      </div>
      <div className="activity-footer">
        <p className="muted small">
          {serie === "leads"
            ? "Entrada registrada no CRM."
            : "Mensagens, áudios e ligações de saída."}{" "}
          Relógio fixo da demonstração.
        </p>
        <details className="activity-data">
          <summary>Ver valores por dia</summary>
          <div className="table-scroll">
            <table>
              <caption className="vc-sr-only">
                Atividade por dia no recorte: leads, contatos e média móvel da
                métrica selecionada.
              </caption>
              <thead>
                <tr>
                  <th scope="col">Dia</th>
                  <th scope="col">Leads</th>
                  <th scope="col">Contatos</th>
                  <th scope="col">Média de 7 dias</th>
                </tr>
              </thead>
              <tbody>
                {dados.map((d) => (
                  <tr key={d.dia}>
                    <th scope="row">{d.dia.split("-").reverse().join("/")}</th>
                    <td>{d.leads}</td>
                    <td>{d.contatos}</td>
                    <td>
                      {d.media.toLocaleString("pt-BR", {
                        maximumFractionDigits: 1,
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </div>
    </section>
  );
}
