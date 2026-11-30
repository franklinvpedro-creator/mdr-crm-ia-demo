import { useUiState } from "./UiSession";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type DragEvent,
} from "react";
import {
  ArrowUpRight,
  Check,
  X,
  Clock,
  ChevronRight,
  Sparkles,
  Inbox,
  Phone,
  GripVertical,
  ArrowLeft,
  ArrowRight,
  ArrowRightLeft,
  MessageCircle,
  LockKeyhole,
  ListTodo,
  Users,
} from "lucide-react";
import type { Etapa, Lead } from "../modelo";
import { ETAPAS, SAIDAS, EQUIPE, REGUA, nomeEtapa } from "../config";
import {
  filtrar,
  contatos,
  parado,
  followups,
  pendenciasGestor,
  type Filtros,
} from "../regras/metricas";
import { horas, ms } from "../regras/motor";
import { pendenciasAntesDaCall } from "../regras/playbook";
import { Filters, Pill, data, tempo } from "./ui";
export type Acoes = {
  abrir: (id: string) => void;
  mover: (l: Lead, etapa?: Etapa) => void;
  aceitar: (l: Lead) => void;
  recusar: (l: Lead) => void;
  marcar: (l: Lead, id: string, status: "realizada" | "no_show") => void;
  contatar: (l: Lead, dia?: number) => void;
};
type CardProps = {
  l: Lead;
  acoes: Acoes;
  dragging: boolean;
  justMoved: boolean;
  onStart: (e: DragEvent<HTMLElement>, l: Lead) => void;
  onEnd: () => void;
};
function Card({ l, acoes, dragging, justMoved, onStart, onEnd }: CardProps) {
  const stale = parado(l);
  const precisaRequalificar =
    l.sugestao?.etapa === "desqualificado" && !l.requalificado;
  const sdr = EQUIPE.find((s) => s.id === l.sdr_id);
  const initials = l.nome
    .split(" ")
    .filter(Boolean)
    .filter((n) => !/^(dr|dra)\.?$/i.test(n));
  const avatar = `${initials[0]?.[0] || ""}${initials.at(-1)?.[0] || ""}`;
  return (
    <article
      className={`lead-card ${stale ? "stale" : ""} ${dragging ? "is-dragging" : ""} ${justMoved ? "just-moved" : ""}`}
      data-testid={`card-${l.id}`}
      draggable={!l.nao_contatar}
      onDragStart={(e) => onStart(e, l)}
      onDragEnd={onEnd}
      aria-label={`${l.nome}, ${nomeEtapa(l.etapa)}`}
    >
      <div className="card-top">
        <span className="lead-avatar" aria-hidden="true">
          {avatar}
        </span>
        <div className="card-identity">
          <button className="lead-open" onClick={() => acoes.abrir(l.id)}>
            <span>{l.nome}</span>
            <ArrowUpRight size={14} />
          </button>
          <p className="lead-meta">{l.especialidade}</p>
        </div>
        <span
          className="card-drag-handle"
          title={
            l.nao_contatar
              ? "Contato bloqueado pelo lead"
              : "Arraste para outra etapa"
          }
          aria-hidden="true"
        >
          {l.nao_contatar ? (
            <LockKeyhole size={16} />
          ) : (
            <GripVertical size={16} />
          )}
        </span>
      </div>
      <div className="lead-tags">
        <Pill>{l.origem}</Pill>
        {l.bant_fora && !l.requalificado && (
          <Pill tone="amber">BANT fora do critério</Pill>
        )}
      </div>
      <div className="card-bottom">
        <span className="card-owner" title={sdr?.nome}>
          <span className="owner-initials" aria-hidden="true">
            {sdr?.iniciais}
          </span>
          {sdr?.nome.split(" ")[0]}
        </span>
        <span>
          <Clock size={12} aria-hidden="true" />{" "}
          {tempo(horas(l.etapa_desde, REGUA.agora))} na etapa
        </span>
      </div>
      <div className="card-bottom card-contact-row">
        <span>
          <MessageCircle size={13} aria-hidden="true" /> {contatos(l)} contatos
        </span>
        {stale && (
          <span className="stale-text">
            {tempo(horas(l.ultimo_contato || l.created_at, REGUA.agora))} parado
          </span>
        )}
      </div>
      {l.sugestao && (
        <div className="suggest-mini">
          <span>
            <Sparkles size={13} aria-hidden="true" /> IA sugere:{" "}
            {nomeEtapa(l.sugestao.etapa)}
          </span>
          <div>
            <button
              aria-label={`Aceitar sugestão de ${l.nome}`}
              title={
                precisaRequalificar
                  ? "Antes de aceitar, registre a tentativa de requalificação na conversa."
                  : "Aceitar sugestão"
              }
              aria-describedby={
                precisaRequalificar ? `requalificar-${l.id}` : undefined
              }
              onClick={() => acoes.aceitar(l)}
            >
              <Check size={15} />
            </button>
            <button
              aria-label={`Recusar sugestão de ${l.nome}`}
              title="Recusar sugestão"
              onClick={() => acoes.recusar(l)}
            >
              <X size={15} />
            </button>
          </div>
        </div>
      )}
      {precisaRequalificar && (
        <small className="suggest-note" id={`requalificar-${l.id}`}>
          Antes de aceitar, registre a tentativa de requalificação.
        </small>
      )}
      {l.revisao && <small className="muted">Análise em revisão</small>}
      <div className="card-actions">
        <button
          className="text-button card-view"
          onClick={() => acoes.abrir(l.id)}
        >
          Ver conversa
        </button>
        <button
          className="text-button move-card"
          aria-label={`Mover ${l.nome}`}
          disabled={l.nao_contatar}
          title={
            l.nao_contatar
              ? "Não contatar não pode ser revertido nesta demonstração"
              : "Escolher outra etapa"
          }
          onClick={() => acoes.mover(l)}
        >
          <ArrowRightLeft size={13} /> Mover
        </button>
      </div>
    </article>
  );
}
export function Kanban({
  leads,
  filtros,
  setFiltros,
  acoes,
}: {
  leads: Lead[];
  filtros: Filtros;
  setFiltros: (f: Filtros) => void;
  acoes: Acoes;
}) {
  const [tab, setTab] = useUiState("kanban.tab", "funil");
  const [queueOpen, setQueueOpen] = useUiState("kanban.fila", false);
  const [dragging, setDragging] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<Etapa | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [justMoved, setJustMoved] = useState<string | null>(null);
  const previousStages = useRef(new Map(leads.map((l) => [l.id, l.etapa])));
  const highlightTimer = useRef<number>();
  const revealFrame = useRef<number>();
  const boardRef = useRef<HTMLDivElement>(null);
  const bankRef = useRef<HTMLDivElement>(null);
  const bankDetails = useRef<HTMLDetailsElement>(null);
  const draggedId = useRef<string | null>(null);
  const scrollFrame = useRef<number>(0);
  const scrollMotion = useRef<{ element: HTMLElement; speed: number } | null>(
    null,
  );
  const scrollSurface = (element: HTMLDivElement | null) => {
    if (!element) return null;
    const board = element.querySelector<HTMLElement>(".board");
    return board && board.scrollWidth > board.clientWidth + 1 ? board : element;
  };
  useLayoutEffect(() => {
    const changes = leads.filter(
      (l) =>
        previousStages.current.has(l.id) &&
        previousStages.current.get(l.id) !== l.etapa,
    );
    previousStages.current = new Map(leads.map((l) => [l.id, l.etapa]));
    if (!changes.length) return;
    window.clearTimeout(highlightTimer.current);
    cancelAnimationFrame(revealFrame.current || 0);
    // Reset da base não é uma movimentação individual e não deve deslocar o quadro.
    if (changes.length !== 1) {
      setJustMoved(null);
      return;
    }
    const moved = changes[0];
    setJustMoved(moved.id);
    setAnnouncement(
      `${moved.nome} foi para ${nomeEtapa(moved.etapa)}. Histórico atualizado.`,
    );
    highlightTimer.current = window.setTimeout(() => setJustMoved(null), 1400);
    revealFrame.current = requestAnimationFrame(() => {
      const isBank = SAIDAS.some((s) => s.id === moved.etapa);
      if (isBank && bankDetails.current) bankDetails.current.open = true;
      const root = isBank ? bankRef.current : boardRef.current;
      const target = root?.querySelector<HTMLElement>(
        `[data-testid="card-${moved.id}"]`,
      );
      if (!target) return;
      const reduced = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      const behavior = reduced ? ("instant" as const) : ("smooth" as const);
      const horizontal = scrollSurface(root);
      if (horizontal) {
        const bounds = horizontal.getBoundingClientRect();
        const cardBounds = target.getBoundingClientRect();
        const left =
          cardBounds.left < bounds.left + 14
            ? cardBounds.left - bounds.left - 14
            : cardBounds.right > bounds.right - 14
              ? cardBounds.right - bounds.right + 14
              : 0;
        if (left) horizontal.scrollBy({ left, behavior });
      }
      const vertical = target.closest<HTMLElement>(".column-cards");
      if (vertical) {
        const bounds = vertical.getBoundingClientRect();
        const cardBounds = target.getBoundingClientRect();
        const top =
          cardBounds.top < bounds.top + 8
            ? cardBounds.top - bounds.top - 8
            : cardBounds.bottom > bounds.bottom - 8
              ? cardBounds.bottom - bounds.bottom + 8
              : 0;
        if (top) vertical.scrollBy({ top, behavior });
      }
    });
  }, [leads]);
  useEffect(
    () => () => {
      window.clearTimeout(highlightTimer.current);
      cancelAnimationFrame(revealFrame.current || 0);
    },
    [],
  );
  const stopScroll = () => {
    cancelAnimationFrame(scrollFrame.current);
    scrollFrame.current = 0;
    scrollMotion.current = null;
  };
  const finishDrag = () => {
    stopScroll();
    draggedId.current = null;
    setDragging(null);
    setDropTarget(null);
  };
  useEffect(() => {
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") finishDrag();
    };
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("keydown", escape);
      cancelAnimationFrame(scrollFrame.current);
    };
  }, []);
  const startDrag = (e: DragEvent<HTMLElement>, l: Lead) => {
    if (l.nao_contatar) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("application/x-mdr-lead", l.id);
    e.dataTransfer.setData("text/plain", l.id);
    draggedId.current = l.id;
    setDragging(l.id);
    setAnnouncement(
      `Movendo ${l.nome}. Solte em uma etapa para revisar o movimento.`,
    );
  };
  const autoScroll = (
    e: DragEvent<HTMLDivElement>,
    root: HTMLDivElement | null,
  ) => {
    if (!draggedId.current) return;
    const element = scrollSurface(root);
    if (!element) return;
    const bounds = element.getBoundingClientRect();
    const threshold = 72;
    const speed =
      e.clientX < bounds.left + threshold
        ? -12
        : e.clientX > bounds.right - threshold
          ? 12
          : 0;
    if (!speed) {
      stopScroll();
      return;
    }
    scrollMotion.current = { element, speed };
    if (scrollFrame.current) return;
    const tick = () => {
      const motion = scrollMotion.current;
      if (!motion || !draggedId.current) return;
      motion.element.scrollLeft += motion.speed;
      scrollFrame.current = requestAnimationFrame(tick);
    };
    scrollFrame.current = requestAnimationFrame(tick);
  };
  const dropProps = (etapa: Etapa) => ({
    "data-testid": `column-${etapa}`,
    "data-stage": etapa,
    "aria-label": `Etapa ${nomeEtapa(etapa)}`,
    onDragOver: (e: DragEvent<HTMLElement>) => {
      if (!draggedId.current) return;
      e.preventDefault();
      const l = leads.find((x) => x.id === draggedId.current);
      e.dataTransfer.dropEffect = l?.etapa === etapa ? "none" : "move";
      setDropTarget(l?.etapa === etapa ? null : etapa);
    },
    onDragLeave: (e: DragEvent<HTMLElement>) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null))
        setDropTarget(null);
    },
    onDrop: (e: DragEvent<HTMLElement>) => {
      e.preventDefault();
      const id =
        e.dataTransfer.getData("application/x-mdr-lead") || draggedId.current;
      const l = leads.find((x) => x.id === id);
      const internal = id && id === draggedId.current;
      finishDrag();
      if (!internal || !l || l.nao_contatar || l.etapa === etapa) return;
      setAnnouncement(
        `Destino ${nomeEtapa(etapa)} escolhido para ${l.nome}. Confirme o movimento.`,
      );
      acoes.mover(l, etapa);
    },
  });
  const card = (l: Lead) => (
    <Card
      key={l.id}
      l={l}
      acoes={acoes}
      dragging={dragging === l.id}
      justMoved={justMoved === l.id}
      onStart={startDrag}
      onEnd={finishDrag}
    />
  );
  const base = filtrar(leads, filtros);
  // Calls nas próximas 24 h com checklist incompleto também viram pendência do gestor.
  const pending = [...pendenciasGestor(base), ...pendenciasAntesDaCall(base)];
  const calls = base.flatMap((l) =>
    l.calls
      .filter((c) => c.status === "agendada" && ms(c.inicio) <= ms(REGUA.agora))
      .map((c) => ({ l, c })),
  );
  const fora = base.filter((l) => SAIDAS.some((s) => s.id === l.etapa));
  const aguardandoResposta = (l: Lead) =>
    !l.nao_contatar &&
    l.etapa !== "vendido" &&
    !SAIDAS.some((s) => s.id === l.etapa) &&
    l.eventos.filter((e) => ["mensagem", "audio"].includes(e.tipo)).at(-1)
      ?.direcao === "entrada";
  const queueCount =
    calls.length +
    base.reduce(
      (n, l) =>
        n +
        Number(aguardandoResposta(l)) +
        Number(parado(l)) +
        followups(l).filter((x) => x.devido && !x.feito).length,
      0,
    );
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Funil de leads</h1>
          <p className="muted">
            Arraste um card para mudar de etapa ou use Mover.
          </p>
        </div>
        <div className="heading-actions">
          <Pill tone="green">
            <span className="status-dot" /> Operação simulada
          </Pill>
          <button
            className={`btn queue-toggle ${queueOpen && tab === "funil" ? "active" : ""}`}
            aria-expanded={queueOpen && tab === "funil"}
            aria-controls="fila-hoje"
            onClick={() => {
              setQueueOpen(tab === "gestor" || !queueOpen);
              setTab("funil");
            }}
          >
            <ListTodo size={16} /> Fila de hoje{" "}
            <span className="counter">{queueCount}</span>
          </button>
        </div>
      </div>
      <div className="summary-line">
        <div>
          <span className="vd-tile" aria-hidden="true"><Users /></span>
          <strong>{base.length}</strong>
          <span>leads no recorte</span>
        </div>
        <div>
          <span className="vd-tile ia" aria-hidden="true"><Sparkles /></span>
          <strong>{base.filter((l) => l.sugestao).length}</strong>
          <span>sugestões aguardando SDR</span>
        </div>
        <div>
          <span className="vd-tile rosa" aria-hidden="true"><Clock /></span>
          <strong>{base.filter((l) => parado(l)).length}</strong>
          <span>parados há mais de {REGUA.paradoHoras} h</span>
        </div>
        <div>
          <span className="vd-tile azul" aria-hidden="true"><Phone /></span>
          <strong>{calls.length}</strong>
          <span>calls para marcar</span>
        </div>
      </div>
      <Filters value={filtros} onChange={setFiltros} search count={base.length} total={leads.length} />
      <div className="tabbar">
        <button
          className={tab === "funil" ? "active" : ""}
          onClick={() => setTab("funil")}
        >
          Funil da mentoria
        </button>
        <button
          className={tab === "gestor" ? "active" : ""}
          onClick={() => setTab("gestor")}
        >
          Pendências do gestor <span className="counter">{pending.length}</span>
        </button>
      </div>
      {tab === "gestor" ? (
        <div className="panel">
          {pending.length ? (
            <table>
              <thead>
                <tr>
                  <th>Lead</th>
                  <th>SDR</th>
                  <th>Pendência</th>
                  <th>Ação</th>
                </tr>
              </thead>
              <tbody>
                {pending.map((p, i) => (
                  <tr key={i}>
                    <td>{p.lead.nome}</td>
                    <td>{EQUIPE.find((s) => s.id === p.lead.sdr_id)?.nome}</td>
                    <td>
                      <Pill tone="amber">{p.texto}</Pill>
                    </td>
                    <td>
                      <button
                        className="btn"
                        onClick={() => acoes.abrir(p.lead.id)}
                      >
                        Abrir lead <ArrowUpRight size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="empty">Nenhuma pendência neste recorte.</div>
          )}
          <p className="live-note">
            O gestor acompanha. Quem registra a ação no lead é a SDR.
          </p>
        </div>
      ) : (
        <div
          className={`board-layout ${dragging ? "board-dragging" : ""} ${queueOpen ? "queue-open" : "queue-closed"}`}
        >
          <div className="board-area">
            <div className="board-help">
              <span>
                {ETAPAS.length} etapas · histórico preservado em cada movimento
              </span>
              <div className="board-navigation">
                <button
                  className="icon-btn"
                  aria-label="Etapas anteriores"
                  onClick={() =>
                    scrollSurface(boardRef.current)?.scrollBy({
                      left: -440,
                      behavior: window.matchMedia(
                        "(prefers-reduced-motion: reduce)",
                      ).matches
                        ? "instant"
                        : "smooth",
                    })
                  }
                >
                  <ArrowLeft size={16} />
                </button>
                <button
                  className="icon-btn"
                  aria-label="Etapas seguintes"
                  onClick={() =>
                    scrollSurface(boardRef.current)?.scrollBy({
                      left: 440,
                      behavior: window.matchMedia(
                        "(prefers-reduced-motion: reduce)",
                      ).matches
                        ? "instant"
                        : "smooth",
                    })
                  }
                >
                  <ArrowRight size={16} />
                </button>
              </div>
            </div>
            <p className="sr-only" aria-live="polite">
              {announcement}
            </p>
            <div
              className="board-scroll"
              ref={boardRef}
              onDragOver={(e) => autoScroll(e, boardRef.current)}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null))
                  stopScroll();
              }}
            >
              <div className="board">
                {ETAPAS.map((et, i) => (
                  <section
                    className={`kanban-column ${dropTarget === et.id ? "drop-target" : ""}`}
                    key={et.id}
                    {...dropProps(et.id)}
                  >
                    <header>
                      <div>
                        <span
                          className="column-dot"
                          style={{ opacity: 0.35 + i * 0.1 }}
                        />
                        <h2>{et.nome}</h2>
                      </div>
                      <span className="counter">
                        {base.filter((l) => l.etapa === et.id).length}
                      </span>
                    </header>
                    <div className="column-cards">
                      {base.filter((l) => l.etapa === et.id).map(card)}
                      {!base.some((l) => l.etapa === et.id) && (
                        <div className="column-empty">
                          {dragging
                            ? "Solte o lead aqui"
                            : "Nenhum lead nesta etapa"}
                        </div>
                      )}
                    </div>
                  </section>
                ))}
              </div>
            </div>
            <details className="bank" ref={bankDetails}>
              <summary
                onDragEnter={() => {
                  if (draggedId.current && bankDetails.current)
                    bankDetails.current.open = true;
                }}
              >
                <Inbox size={17} />
                <span>Banco de leads</span>
                <span className="counter">{fora.length}</span>
                <small className="muted">Saídas com histórico preservado</small>
              </summary>
              <div
                className="bank-columns"
                ref={bankRef}
                onDragOver={(e) => autoScroll(e, bankRef.current)}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null))
                    stopScroll();
                }}
              >
                {SAIDAS.map((s) => (
                  <section
                    className={`kanban-column ${dropTarget === s.id ? "drop-target" : ""}`}
                    key={s.id}
                    {...dropProps(s.id)}
                  >
                    <header>
                      <h2>{s.nome}</h2>
                      <span className="counter">
                        {fora.filter((l) => l.etapa === s.id).length}
                      </span>
                    </header>
                    <div className="column-cards">
                      {fora.filter((l) => l.etapa === s.id).map(card)}
                      {!fora.some((l) => l.etapa === s.id) && (
                        <div className="column-empty">
                          {dragging
                            ? "Solte o lead aqui"
                            : "Nenhum lead nesta saída"}
                        </div>
                      )}
                    </div>
                  </section>
                ))}
              </div>
            </details>
            <p className="live-note">
              <Sparkles size={14} />
              Qualificação de exemplo, a definir: médico, faixa a partir de R$
              20 mil e mudança em até 30 dias.
            </p>
          </div>
          {queueOpen && (
            <aside className="queue" id="fila-hoje" aria-label="Fila de hoje">
              <div className="queue-title">
                <h2>Fila de hoje</h2>
                <span className="mono">12 NOV</span>
              </div>
              <p className="muted small">Prioridade para a próxima conversa.</p>
              {EQUIPE.filter(
                (s) =>
                  s.papel === "sdr" &&
                  (filtros.sdr === "todos" || filtros.sdr === s.id),
              ).map((s) => {
                const ls = base.filter((l) => l.sdr_id === s.id),
                  responder = ls.filter(aguardandoResposta);
                const follows = ls.flatMap((l) =>
                  followups(l)
                    .filter((x) => x.devido && !x.feito)
                    .map((x) => ({ ...x, l })),
                );
                return (
                  <div className="queue-sdr" key={s.id}>
                    <div className="person-cell">
                      <span className="avatar">{s.iniciais}</span>
                      <b>{s.nome}</b>
                    </div>
                    <div className="queue-group">
                      <h3>
                        Responder agora <span>{responder.length}</span>
                      </h3>
                      {responder.map((l) => (
                        <button
                          className="queue-item"
                          key={l.id}
                          onClick={() => acoes.abrir(l.id)}
                        >
                          <span>
                            {l.nome}
                            <small>Última mensagem é do lead</small>
                          </span>
                          <ChevronRight size={14} />
                        </button>
                      ))}
                      {!responder.length && (
                        <p className="small muted">Tudo respondido.</p>
                      )}
                    </div>
                    <div className="queue-group">
                      <h3>
                        Follow-ups <span>{follows.length}</span>
                      </h3>
                      {follows.map((x) => (
                        <button
                          className="queue-item"
                          key={x.l.id + x.dia}
                          onClick={() => acoes.contatar(x.l, x.dia)}
                        >
                          <span>
                            {x.l.nome}
                            <small>
                              D{x.dia} · {data(x.em)}
                            </small>
                          </span>
                          <ChevronRight size={14} />
                        </button>
                      ))}
                    </div>
                    <div className="queue-group">
                      <h3>
                        Parados há {REGUA.paradoHoras} h{" "}
                        <span>{ls.filter((l) => parado(l)).length}</span>
                      </h3>
                      {ls
                        .filter((l) => parado(l))
                        .map((l) => (
                          <button
                            className="queue-item"
                            key={l.id}
                            onClick={() => acoes.abrir(l.id)}
                          >
                            <span>
                              {l.nome}
                              <small>
                                {tempo(
                                  horas(
                                    l.ultimo_contato || l.created_at,
                                    REGUA.agora,
                                  ),
                                )}{" "}
                                sem contato
                              </small>
                            </span>
                            <ChevronRight size={14} />
                          </button>
                        ))}
                    </div>
                  </div>
                );
              })}
              <div className="queue-group">
                <h3>
                  <Phone size={13} /> Calls para marcar{" "}
                  <span>{calls.length}</span>
                </h3>
                {calls.map(({ l, c }) => (
                  <div className="queue-call" key={c.id}>
                    <button
                      className="text-button"
                      onClick={() => acoes.abrir(l.id)}
                    >
                      {l.nome}
                    </button>
                    <small className="muted">{data(c.inicio)}</small>
                    <div>
                      <button
                        onClick={() => acoes.marcar(l, c.id, "realizada")}
                      >
                        Realizada
                      </button>
                      <button onClick={() => acoes.marcar(l, c.id, "no_show")}>
                        No-show
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </aside>
          )}
        </div>
      )}
    </>
  );
}
