import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import type { Lead } from "../modelo";
import { REGUA } from "../config";
import type { Filtros } from "../regras/metricas";
import { agregarAtividade } from "./AtividadeChart";
import "./atividade-mapa.css";

type Serie = "leads" | "contatos";
const DIA = 86_400_000;
const nomesDias = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const emUtc = (dia: string) => new Date(`${dia}T12:00:00Z`).getTime();
const diaSemana = (dia: string) => (new Date(emUtc(dia)).getUTCDay() + 6) % 7;
const dataCurta = (dia: string) => `${dia.slice(8)}/${dia.slice(5, 7)}`;
const dataLonga = (dia: string) => new Date(`${dia}T12:00:00-03:00`).toLocaleDateString("pt-BR", {
  timeZone: "America/Fortaleza", weekday: "long", day: "numeric", month: "long",
});

/** Usa a mesma janela e os mesmos eventos do gráfico de tubos. A semana começa na segunda. */
export function agregarMapa(
  base: Pick<Lead, "created_at" | "eventos">[],
  periodo: Filtros["periodo"] = "30dias",
  agora = REGUA.agora,
) {
  const atividade = agregarAtividade(base, periodo, agora);
  const inicio = emUtc(atividade[0].dia) - diaSemana(atividade[0].dia) * DIA;
  const dias = atividade.map((d) => ({
    ...d,
    linha: diaSemana(d.dia),
    semana: Math.floor((emUtc(d.dia) - inicio) / (7 * DIA)),
  }));
  const semanas = Array.from({ length: dias.at(-1)!.semana + 1 }, (_, indice) => {
    const recorte = dias.filter((d) => d.semana === indice);
    return {
      indice,
      inicio: recorte[0].dia,
      fim: recorte.at(-1)!.dia,
      leads: recorte.reduce((n, d) => n + d.leads, 0),
      contatos: recorte.reduce((n, d) => n + d.contatos, 0),
    };
  });
  return { dias, semanas };
}

export function AtividadeMapa({ base, periodo = "30dias" }: { base: Lead[]; periodo?: Filtros["periodo"] }) {
  const [serie, setSerie] = useState<Serie>("contatos");
  const [selecionado, setSelecionado] = useState<string | null>(null);
  const [previa, setPrevia] = useState<string | null>(null);
  const [entrou, setEntrou] = useState(false);
  const raiz = useRef<HTMLElement>(null);
  const id = `mapa-${useId().replace(/:/g, "")}`;
  const { dias, semanas } = useMemo(() => agregarMapa(base, periodo), [base, periodo]);
  const totais = dias.reduce((n, d) => ({ leads: n.leads + d.leads, contatos: n.contatos + d.contatos }), { leads: 0, contatos: 0 });
  const pico = dias.reduce((a, b) => b[serie] >= a[serie] ? b : a);
  const dia = dias.find((d) => d.dia === (previa || selecionado)) || pico;
  const maximo = Math.max(1, pico[serie]);
  const maxSemana = Math.max(1, ...semanas.map((s) => s[serie]));
  const diasAtivos = dias.filter((d) => d[serie] > 0).length;
  const nomeSerie = serie === "leads" ? "leads" : "contatos";

  useEffect(() => {
    const node = raiz.current;
    if (!node) return;
    const observador = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setEntrou(true); observador.disconnect(); }
    }, { threshold: .12 });
    observador.observe(node);
    return () => observador.disconnect();
  }, []);

  const navegar = (e: KeyboardEvent<HTMLButtonElement>, indice: number) => {
    const movimento: Record<string, number> = { ArrowDown: 1, ArrowUp: -1, ArrowLeft: -7, ArrowRight: 7 };
    const deslocamento = movimento[e.key];
    if (deslocamento === undefined) return;
    const destino = dias[indice + deslocamento];
    if (!destino) return;
    e.preventDefault();
    raiz.current?.querySelector<HTMLButtonElement>(`[data-dia="${destino.dia}"]`)?.focus();
  };

  return (
    <section className={`panel full-panel am-panel${entrou ? " am-enter" : ""}`} ref={raiz} aria-labelledby={`${id}-titulo`}>
      <header className="panel-head am-head">
        <div>
          <h2 id={`${id}-titulo`}>Ritmo da operação</h2>
          <p>Cada quadrado é um dia. Veja onde a conversa ganhou ritmo.</p>
        </div>
        <div className="am-switch" role="group" aria-label="Métrica do mapa de atividade">
          {(["leads", "contatos"] as Serie[]).map((s) => (
            <button type="button" key={s} aria-pressed={serie === s} onClick={() => { setSerie(s); setPrevia(null); }}>
              {s === "leads" ? "Leads" : "Contatos"} <span>{totais[s]}</span>
            </button>
          ))}
        </div>
      </header>
      <div className="am-body">
        <div className="am-calendar">
          <div className="am-grid" style={{ "--am-semanas": semanas.length } as CSSProperties} role="group" aria-label={`Atividade diária: ${dataCurta(dias[0].dia)} a ${dataCurta(dias.at(-1)!.dia)}`}>
            {semanas.map((s) => <span key={s.indice} className="am-week" style={{ gridColumn: s.indice + 2, gridRow: 1 }}>{dataCurta(s.inicio)}<span> a {dataCurta(s.fim)}</span></span>)}
            {nomesDias.map((nome, i) => <span key={nome} className="am-weekday" style={{ gridColumn: 1, gridRow: i + 2 }}>{nome}</span>)}
            {dias.map((d, i) => {
              const intensidade = d[serie] === 0 ? 0 : Math.max(1, Math.ceil(d[serie] / maximo * 4));
              const ativo = d.dia === dia.dia;
              return (
                <button
                  type="button"
                  className={`am-cell am-level-${intensidade}${ativo ? " is-active" : ""}`}
                  key={d.dia}
                  data-dia={d.dia}
                  style={{ gridColumn: d.semana + 2, gridRow: d.linha + 2, "--am-delay": `${i * 14}ms` } as CSSProperties}
                  aria-label={`${dataLonga(d.dia)}: ${d.leads} leads e ${d.contatos} contatos da SDR`}
                  aria-describedby={ativo ? `${id}-detalhe` : undefined}
                  aria-pressed={selecionado === d.dia}
                  onMouseEnter={() => setPrevia(d.dia)}
                  onMouseLeave={() => setPrevia(null)}
                  onFocus={() => setPrevia(d.dia)}
                  onBlur={() => setPrevia(null)}
                  onClick={() => setSelecionado(selecionado === d.dia ? null : d.dia)}
                  onKeyDown={(e) => navegar(e, i)}
                >
                  <span className="am-day-number">{Number(d.dia.slice(8))}</span>
                  <strong>{d[serie]}</strong>
                </button>
              );
            })}
          </div>
          <div className="am-legend">
            <span>{diasAtivos} {diasAtivos === 1 ? "dia com atividade" : "dias com atividade"}</span>
            <span className="am-scale">Menos <i className="am-level-0" /><i className="am-level-1" /><i className="am-level-2" /><i className="am-level-3" /><i className="am-level-4" /> Mais</span>
          </div>
        </div>
        <aside className="am-detail" aria-label="Detalhe do dia">
          <div id={`${id}-detalhe`} className="am-day-detail" aria-live="polite" aria-atomic="true">
            <p>{dataLonga(dia.dia)}</p>
            <div className="am-selected-total"><strong>{dia[serie]}</strong><span>{nomeSerie} no dia</span></div>
            <div className="am-pair"><span>Novos leads <b>{dia.leads}</b></span><span>Contatos da SDR <b>{dia.contatos}</b></span></div>
          </div>
          <div className="am-week-bars" aria-label={`${nomeSerie} por semana`}>
            <h3>Acumulado por semana</h3>
            {semanas.map((s) => (
              <div className="am-week-bar" key={s.indice}>
                <span>{dataCurta(s.inicio)}</span>
                <div className="am-track" aria-hidden="true"><i style={{ "--am-volume": `${s[serie] / maxSemana * 100}%` } as CSSProperties} /></div>
                <strong>{s[serie]}</strong>
              </div>
            ))}
          </div>
        </aside>
      </div>
      <footer className="am-footer">
        <span>{totais[serie] === 0 ? "Sem atividade neste recorte. Ajuste os filtros para explorar outros leads." : `Pico do recorte: ${pico[serie]} ${nomeSerie} em ${dataCurta(pico.dia)}.`}</span>
        <span>Selecione um dia para manter o detalhe.</span>
      </footer>
    </section>
  );
}
