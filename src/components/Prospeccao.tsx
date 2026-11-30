import { useUiState } from "./UiSession";
/**
 * Tela Prospecção: a fila de execução do dia. Uma linha por lead com ação
 * devida hoje, script aprovado sugerido e as ações da SDR. Tudo é simulação:
 * em produção, envio e resposta vêm do WhatsApp.
 * Autor: Pedro.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  AlertCircle,
  ArrowUpRight,
  Check,
  Copy,
  FileUp,
  MessageSquare,
  Moon,
  Phone,
  Search,
  Send,
  Upload,
  X,
} from "lucide-react";
import type { Lead, SeedLead } from "../modelo";
import { EQUIPE, ETAPAS, SAIDAS, REGUA, nomeEtapa } from "../config";
import * as P from "../regras/prospeccao";
import type { ItemFila } from "../regras/prospeccao";
import { aprovados, contextoDoLead, nomeCategoria, preencher, CATEGORIAS, type Script } from "../regras/scripts";
import type { Cadencia } from "../regras/cadencias";
import { Modal, Pill } from "./ui";
import { copiar, lerArquivo } from "./area";
import { ORIGENS_V2 } from "../regras/origem";
import { quentesDoInsta } from "../regras/quentes-insta";
import { tempoEspera } from "../regras/resposta5min";
import { slaPrimeiraResposta } from "../regras/plantao";

export type AcoesFila = {
  registrarEnvio: (item: ItemFila, script: Script | null) => boolean;
  ligar: (item: ItemFila) => void;
  respondeu: (item: ItemFila) => void;
  semResposta: (item: ItemFila) => void;
  abrirConversa: (item: ItemFila, script: Script | null) => void;
  lote: (itens: { item: ItemFila; script: Script | null }[]) => void;
  importar: (seeds: SeedLead[], nome: string) => void;
};
const primeiro = (n: string) => n.split(" ")[0];
const sdrNome = (id: string) => EQUIPE.find((s) => s.id === id)?.nome || "SDR";

export function Prospeccao({
  leads,
  scripts,
  cadencias,
  acoes,
  avisar,
  abrir,
  extra,
}: {
  leads: Lead[];
  scripts: Script[];
  cadencias: Cadencia[];
  acoes: AcoesFila;
  avisar: (t: string, erro?: boolean) => void;
  /** Abre a conversa do lead (Quentes do Insta). */
  abrir?: (id: string) => void;
  /** Blocos das automações (agenda, base parada) logo abaixo da fila. */
  extra?: ReactNode;
}) {
  const agora = REGUA.agora;
  const quentesInsta = useMemo(() => quentesDoInsta(leads, undefined, agora), [leads, agora]);
  const [canalHoje, setCanalHoje] = useUiState<"todos" | "mensagem" | "ligacao">("fila.canal", "todos");
  const [etapa, setEtapa] = useUiState("fila.etapa", "todas");
  const [lista, setLista] = useUiState("fila.lista", "todas");
  const [cat, setCat] = useUiState("fila.cat", "todas");
  const [sdr, setSdr] = useUiState("fila.sdr", "todas");
  const [busca, setBusca] = useUiState("fila.busca", "");
  const [escolha, setEscolha] = useState<Record<string, string>>({});
  const [sel, setSel] = useState<Set<string>>(new Set());
  useEffect(() => setSel(new Set()), [canalHoje, etapa, lista, cat, sdr, busca]);
  const [ativo, setAtivo] = useState<string | null>(null);
  const [modal, setModal] = useState<"importar" | "lote" | null>(null);
  const [manual, setManual] = useState<string | null>(null);
  const fila = useMemo(() => P.filaDoDia(leads, scripts, agora), [leads, scripts, agora]);
  const listas = [...new Set(fila.map((x) => x.lista))].sort();
  const norm = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const scriptDe = (x: ItemFila): Script | null => {
    const id = escolha[x.lead.id] ?? x.script_id;
    return scripts.find((s) => s.id === id && s.status === "aprovado") || null;
  };
  const visiveis = fila.filter(
    (x) =>
      (canalHoje === "todos" || x.canal === canalHoje) &&
      (etapa === "todas" || x.lead.etapa === etapa) &&
      (lista === "todas" || x.lista === lista) &&
      (sdr === "todas" || x.lead.sdr_id === sdr) &&
      (cat === "todas" || scriptDe(x)?.categoria === cat) &&
      (!busca || norm(`${x.lead.nome} ${x.lead.especialidade} ${x.lista}`).includes(norm(busca))),
  );
  const { feitos, total } = P.contagemDoDia(visiveis);
  const silencio = P.emSilencio(agora);
  const ok = aprovados(scripts);
  useEffect(() => {
    if (ativo && !visiveis.some((x) => x.lead.id === ativo)) setAtivo(visiveis[0]?.lead.id || null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visiveis.map(x => x.lead.id).join("|")]);

  const textoDe = (x: ItemFila) => {
    const s = scriptDe(x);
    return s ? preencher(s.corpo, contextoDoLead(x.lead, agora)) : null;
  };
  const copiarItem = async (x: ItemFila) => {
    const t = textoDe(x);
    if (!t) return avisar("Escolha um script aprovado antes de copiar.", true);
    const ok = await copiar(t.texto);
    if (!ok) {
      setManual(t.texto);
      return avisar("A área de transferência não respondeu. Copie o texto na janela.", true);
    }
    avisar(
      t.faltando.length
        ? `Script copiado. Falta preencher ${t.faltando.map((v) => `{{${v}}}`).join(", ")} antes de mandar.`
        : `Script de ${primeiro(x.lead.nome)} copiado.`,
    );
  };
  const enviar = (x: ItemFila) => {
    if (x.feito) return;
    if (x.canal === "ligacao") return acoes.ligar(x);
    const t = textoDe(x);
    if (t?.faltando.length)
      return avisar(`Falta ${t.faltando.map((v) => `{{${v}}}`).join(", ")}. Abra a conversa para preencher.`, true);
    acoes.registrarEnvio(x, scriptDe(x));
  };

  // Teclado: J/K navegam, C copia, E registra envio, R respondeu, N sem resposta, Enter abre.
  const estado = useRef({ visiveis, ativo });
  estado.current = { visiveis, ativo };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement;
      if (alvo.closest("input, textarea, select, [contenteditable='true']")) return;
      if (document.querySelector('[role="dialog"]')) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const { visiveis: vs, ativo: a } = estado.current;
      const i = vs.findIndex((x) => x.lead.id === a);
      const x = vs[i];
      const ir = (d: number) => {
        const prox = vs[Math.min(Math.max(i + d, 0), vs.length - 1)];
        if (!prox) return;
        setAtivo(prox.lead.id);
        document.querySelector(`[data-testid="fila-${prox.lead.id}"]`)?.scrollIntoView({ block: "nearest" });
      };
      const k = e.key.toLowerCase();
      if (k === "j" || e.key === "ArrowDown") ir(i < 0 ? 0 : 1);
      else if (k === "k" || e.key === "ArrowUp") ir(-1);
      else if (!x) return;
      else if (k === "c") copiarItem(x);
      else if (k === "e") enviar(x);
      else if (k === "r") x.feito && !x.resultado && acoes.respondeu(x);
      else if (k === "n") x.feito && !x.resultado && acoes.semResposta(x);
      else if (e.key === "Enter") acoes.abrirConversa(x, scriptDe(x));
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [acoes, escolha, scripts]);

  const pendentesSel = visiveis.filter((x) => sel.has(x.lead.id) && !x.feito);
  const todosSel = visiveis.filter((x) => !x.feito).every((x) => sel.has(x.lead.id)) && visiveis.some((x) => !x.feito);

  return (
    <div className="pp" data-testid="tela-prospeccao">
      <div className="page-heading">
        <div>
          <h1>Prospecção</h1>
          <p className="muted">A fila do dia: primeiro contato e follow-ups devidos, com o script aprovado de cada etapa.</p>
        </div>
        <div className="heading-actions">
          <span className="pp-feito" data-testid="feito-hoje">
            Feito hoje: <b>{feitos}</b> de {total}
          </span>
          <button className="btn" onClick={() => setModal("importar")}>
            <Upload size={15} /> Importar lista
          </button>
        </div>
      </div>
      <div className="pp-metas" aria-label="Metas do dia">
        {EQUIPE.filter((s) => s.papel === "sdr").map((s) => {
          const m = P.metasDoDia(leads, s.id, agora);
          return (
            <div key={s.id} className="pp-meta">
              <span
                className="vd-capsula"
                role="img"
                aria-label={`${m.primeiros.feito} de ${m.primeiros.meta} primeiros contatos`}
                style={{ ["--vd-nivel" as string]: `${Math.max(6, Math.min(100, (100 * m.primeiros.feito) / Math.max(1, m.primeiros.meta)))}%` }}
              >
                <i />
              </span>
              <span className="avatar">{s.iniciais}</span>
              <div>
                <b>{primeiro(s.nome)}</b>
                <span>
                  {m.primeiros.faltam ? `Faltam ${m.primeiros.faltam} primeiros contatos` : "Primeiros contatos do dia feitos"}
                  {", "}
                  {m.followups.faltam ? `${m.followups.faltam} follow-ups` : "follow-ups em dia"}
                </span>
                <span className="pp-bar" aria-hidden="true">
                  <i style={{ width: `${Math.min(100, (100 * m.primeiros.feito) / Math.max(1, m.primeiros.meta))}%` }} />
                </span>
              </div>
              <small className={m.primeiros.noRitmo ? "ok" : ""}>{m.primeiros.noRitmo ? "No ritmo" : `Ritmo: ${m.primeiros.esperado} até agora`}</small>
            </div>
          );
        })}
      </div>
      <p className="pp-sim">
        <AlertCircle size={15} /> Na versão real, envio e resposta são lidos do WhatsApp. Aqui é simulação: nada é enviado.
      </p>
      {silencio && (
        <p className="pp-sim warn" role="note">
          <Moon size={15} /> Janela de silêncio: o CRM não sugere envio entre 21h e 8h nem no domingo.
        </p>
      )}
      <div className="toolbar pp-toolbar">
        <div className="sc-seg" role="radiogroup" aria-label="Canal de hoje">
          <span className="sc-seg-l">Canal de hoje</span>
          {(
            [
              ["todos", "Todos"],
              ["mensagem", "Mensagem"],
              ["ligacao", "Ligação"],
            ] as const
          ).map(([id, nome]) => (
            <button key={id} role="radio" aria-checked={canalHoje === id} className={canalHoje === id ? "on" : ""} onClick={() => setCanalHoje(id)}>
              {nome}
            </button>
          ))}
        </div>
        <label>
          Etapa
          <select aria-label="Filtrar etapa" value={etapa} onChange={(e) => setEtapa(e.target.value)}>
            <option value="todas">Todas</option>
            {[...ETAPAS, ...SAIDAS].map((e) => (
              <option key={e.id} value={e.id}>
                {e.nome}
              </option>
            ))}
          </select>
        </label>
        <label>
          Lista ou origem
          <select aria-label="Filtrar lista" value={lista} onChange={(e) => setLista(e.target.value)}>
            <option value="todas">Todas</option>
            {listas.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </label>
        <label>
          Categoria do script
          <select aria-label="Filtrar categoria" value={cat} onChange={(e) => setCat(e.target.value)}>
            <option value="todas">Todas</option>
            {CATEGORIAS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>
        </label>
        <label>
          SDR
          <select aria-label="Filtrar SDR" value={sdr} onChange={(e) => setSdr(e.target.value)}>
            <option value="todas">Todas</option>
            {EQUIPE.filter((s) => s.papel === "sdr").map((s) => (
              <option key={s.id} value={s.id}>
                {s.nome}
              </option>
            ))}
          </select>
        </label>
        <label className="search">
          Buscar
          <div>
            <Search size={15} />
            <input aria-label="Buscar na fila" placeholder="Nome, especialidade ou lista" value={busca} onChange={(e) => setBusca(e.target.value)} />
          </div>
        </label>
      </div>
      {sel.size > 0 && (
        <div className="pp-bulk" role="region" aria-label="Seleção em massa">
          <b>{sel.size} selecionados</b>
          <span className="sc-mini">{pendentesSel.filter((x) => x.canal !== "ligacao").length} prontos para registrar envio</span>
          <span className="sc-grow" />
          <button className="btn" onClick={() => setSel(new Set())}>
            Limpar seleção
          </button>
          <button className="btn primary" disabled={!pendentesSel.length} onClick={() => setModal("lote")}>
            <Send size={15} /> Registrar envio em lote
          </button>
        </div>
      )}
      <div className="pp-filter-status" role="status"><span><b>{visiveis.length}</b> de {fila.length} leads na fila · os filtros acima valem para a fila do dia</span><button className="btn subtle" onClick={() => { setCanalHoje("todos"); setEtapa("todas"); setLista("todas"); setCat("todas"); setSdr("todas"); setBusca(""); setSel(new Set()); }}>Limpar filtros da fila</button></div>
      <div className="panel pp-panel">
        {visiveis.length ? (
          <div className="table-scroll">
            <table className="pp-table">
              <thead>
                <tr>
                  <th className="pp-ck">
                    <input
                      type="checkbox"
                      aria-label="Selecionar todos os pendentes"
                      checked={todosSel}
                      onChange={(e) => setSel(e.target.checked ? new Set(visiveis.filter((x) => !x.feito).map((x) => x.lead.id)) : new Set())}
                    />
                  </th>
                  <th>Lead</th>
                  <th>Lista ou origem</th>
                  <th>Etapa</th>
                  <th>Tentativa</th>
                  <th>Canal</th>
                  <th>Script</th>
                  <th>Próxima ação</th>
                </tr>
              </thead>
              <tbody>
                {visiveis.map((x) => {
                  const s = scriptDe(x);
                  const t = textoDe(x);
                  const id = x.lead.id;
                  const opcoes = ok.filter((o) => (x.canal === "ligacao" ? o.canal === "ligacao" : o.canal !== "ligacao"));
                  return (
                    <tr
                      key={id}
                      data-testid={`fila-${id}`}
                      className={`${ativo === id ? "on" : ""} ${x.feito ? "feito" : ""}`}
                      onClick={() => setAtivo(id)}
                    >
                      <td className="pp-ck">
                        <input
                          type="checkbox"
                          aria-label={`Selecionar ${x.lead.nome}`}
                          disabled={x.feito}
                          checked={sel.has(id)}
                          onChange={(e) => {
                            const n = new Set(sel);
                            if (e.target.checked) n.add(id);
                            else n.delete(id);
                            setSel(n);
                          }}
                        />
                      </td>
                      <td>
                        <b>{x.lead.nome}</b>
                        <small>
                          {x.lead.especialidade}, {sdrNome(x.lead.sdr_id).split(" ")[0]}
                        </small>
                        <small className="pp-inline-facts">{x.lista} · {nomeEtapa(x.lead.etapa)}</small>
                      </td>
                      <td>{x.lista}</td>
                      <td>
                        <span className="pp-etapa">{nomeEtapa(x.lead.etapa)}</span>
                      </td>
                      <td className="pp-tent">
                        <small className="pp-inline-facts">{x.canal === "ligacao" ? "Ligação" : "Mensagem"}{x.horario ? ` · ${x.horario}` : ""}</small>
                        <b>
                          {x.tentativa} de {x.total}
                        </b>
                        <small>
                          {x.tipo === "abertura" ? (x.retomada ? x.nome : "Primeiro contato") : `${x.nome}`}
                          {x.tipo === "abertura" && !x.feito && !x.retomada && P.mesmoDia(x.lead.created_at, agora) ? (
                            <b className="au-espera" data-testid="espera-novo">
                              , esperando há {tempoEspera(Math.floor((new Date(agora).getTime() - new Date(x.lead.created_at).getTime()) / 60000))}{" "}
                              <span className={`rn-tempo ${slaPrimeiraResposta(x.lead.created_at, agora).estado === "no_prazo" ? "ok" : slaPrimeiraResposta(x.lead.created_at, agora).estado === "aviso" ? "atencao" : "estourou"}`} data-testid="sla-novo">
                                ({slaPrimeiraResposta(x.lead.created_at, agora).texto})
                              </span>
                            </b>
                          ) : x.atrasado && !x.feito ? (
                            ", atrasado"
                          ) : (
                            ""
                          )}
                        </small>
                      </td>
                      <td>
                        <span className={`pp-canal ${x.canal}`}>
                          {x.canal === "ligacao" ? <Phone size={14} /> : <MessageSquare size={14} />}
                          {x.canal === "ligacao" ? "Ligação" : "Mensagem"}
                        </span>
                        {x.horario && <small>{x.horario.replace(":00", "h")}</small>}
                      </td>
                      <td className="pp-scr">
                        <select
                          aria-label={`Script para ${x.lead.nome}`}
                          value={s?.id || ""}
                          disabled={x.feito}
                          onChange={(e) => setEscolha({ ...escolha, [id]: e.target.value })}
                        >
                          {!s && <option value="">Sem script aprovado</option>}
                          {opcoes.map((o) => (
                            <option key={o.id} value={o.id}>
                              {o.titulo}
                            </option>
                          ))}
                        </select>
                        {s && <small>{nomeCategoria(s.categoria)}, v{s.versao}{t?.faltando.length ? `, falta ${t.faltando.map((v) => `{{${v}}}`).join(", ")}` : ""}</small>}
                      </td>
                      <td className="pp-acts">
                        {x.feito ? (
                          <>
                            <Pill tone="green">
                              <Check /> {x.canal === "ligacao" ? "Ligação registrada" : "Envio registrado"}
                            </Pill>
                            {x.resultado ? (
                              <Pill tone={x.resultado === "respondeu" ? "green" : ""}>{x.resultado === "respondeu" ? "Respondeu" : "Sem resposta"}</Pill>
                            ) : (
                              <>
                                <button className="btn pp-b" onClick={() => acoes.respondeu(x)}>
                                  Respondeu
                                </button>
                                <button className="btn pp-b" onClick={() => acoes.semResposta(x)} title={x.ultima ? "Última etapa: sem resposta leva ao Banco" : undefined}>
                                  Sem resposta
                                </button>
                              </>
                            )}
                          </>
                        ) : (
                          <>
                            <button className="btn pp-b" onClick={() => copiarItem(x)} disabled={!s} aria-label="Copiar" title="Copiar script preenchido (C)">
                              <Copy size={14} /> Copiar
                            </button>
                            {x.canal === "ligacao" ? (
                              <button className="btn pp-b primary" onClick={() => acoes.ligar(x)}>
                                <Phone size={14} /> Ligação
                              </button>
                            ) : (
                              <button className="btn pp-b primary" onClick={() => enviar(x)} disabled={silencio} title={silencio ? "Janela de silêncio" : "Registrar envio (E)"}>
                                <Send size={14} /> Registrar envio
                              </button>
                            )}
                          </>
                        )}
                        <button className="icon-btn" aria-label={`Abrir conversa com ${x.lead.nome}`} title="Abrir conversa com o script no campo (Enter)" onClick={() => acoes.abrirConversa(x, s)}>
                          <ArrowUpRight size={16} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty">
            Nenhum lead na fila com esses filtros.
            <button className="text-button" onClick={() => { setCanalHoje("todos"); setEtapa("todas"); setLista("todas"); setCat("todas"); setSdr("todas"); setBusca(""); }}>Limpar filtros da fila</button>
          </div>
        )}
        <p className="live-note">
          Atalhos: J e K navegam, C copia, E registra envio, R respondeu, N sem resposta, Enter abre a conversa. Depois da última etapa sem resposta, o lead vai para o Banco.
        </p>
      </div>
      {modal === "importar" && (
        <ImportarLista
          leads={leads}
          cadencias={cadencias}
          fechar={() => setModal(null)}
          importar={(seeds, nome) => {
            acoes.importar(seeds, nome);
            setLista(nome);
            setModal(null);
          }}
        />
      )}
      {quentesInsta.length > 0 && (
        <section className="panel au-insta" aria-label="Quentes do Insta" data-testid="quentes-insta">
          <div className="panel-head">
            <div>
              <h2>Quentes do Insta</h2>
              <p>Comentou, respondeu story, entrou na live ou mandou DM nos últimos 7 dias. Ligação pelo @ do lead.</p>
            </div>
            <Pill>{quentesInsta.length} leads</Pill>
          </div>
          <ul className="au-lista">
            {quentesInsta.map((q) => (
              <li key={q.lead.id}>
                <span>
                  <b>{q.lead.nome}</b>
                  <small>
                    @{q.lead.instagram}, {q.sinais.map((s) => s.motivo).join(", ")}
                  </small>
                </span>
                <span className="counter" title="Pontos de interesse no Instagram">
                  {q.pontos} pts
                </span>
                {abrir && (
                  <button className="text-button" onClick={() => abrir(q.lead.id)}>
                    Abrir conversa
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      {extra}
      {modal === "lote" && (
        <Modal title="Registrar envio em lote" description="Simulação: registra a mensagem em cada conversa. Nada é enviado ao lead." onClose={() => setModal(null)}>
          {(() => {
            const prontos = pendentesSel.filter((x) => x.canal !== "ligacao" && scriptDe(x) && !textoDe(x)?.faltando.length);
            const fora = pendentesSel.length - prontos.length;
            return (
              <>
                <p>
                  <b>{prontos.length}</b> {prontos.length === 1 ? "mensagem será registrada" : "mensagens serão registradas"} com o script de cada linha.
                </p>
                {fora > 0 && <p className="sc-mini">{fora} {fora === 1 ? "linha fica" : "linhas ficam"} de fora: ligação, sem script ou com variável sem dado.</p>}
                <div className="dialog-actions">
                  <button className="btn" onClick={() => setModal(null)}>
                    Cancelar
                  </button>
                  <button
                    className="btn primary"
                    disabled={!prontos.length}
                    onClick={() => {
                      acoes.lote(prontos.map((x) => ({ item: x, script: scriptDe(x) })));
                      setSel(new Set());
                      setModal(null);
                    }}
                  >
                    Confirmar {prontos.length}
                  </button>
                </div>
              </>
            );
          })()}
        </Modal>
      )}
      {manual !== null && (
        <Modal title="Copiar script" description="Selecione o texto e use Ctrl C ou ⌘C." onClose={() => setManual(null)}>
          <textarea className="input sc-export" readOnly value={manual} onFocus={(e) => e.target.select()} autoFocus aria-label="Texto do script" />
        </Modal>
      )}
    </div>
  );
}

function ImportarLista({
  leads,
  cadencias,
  fechar,
  importar,
}: {
  leads: Lead[];
  cadencias: Cadencia[];
  fechar: () => void;
  importar: (seeds: SeedLead[], nome: string) => void;
}) {
  const [texto, setTexto] = useState("");
  const [nome, setNome] = useState("Evento de novembro");
  const [sdr, setSdr] = useState("rodizio");
  const [cad, setCad] = useState("");
  const [origemLista, setOrigemLista] = useState("");
  const [arquivo, setArquivo] = useState("");
  const [erroArquivo, setErro] = useState("");
  const { resultado, erroCsv } = useMemo(() => {
    if (!texto.trim()) return { resultado: null, erroCsv: "" };
    try {
      return {
        resultado: P.prepararLista(P.lerCsv(texto), { nomeLista: nome.trim() || "Lista sem nome", sdr, existentes: leads, cadencia_id: cad || undefined, origem: origemLista }),
        erroCsv: "",
      };
    } catch (e) {
      return { resultado: null, erroCsv: (e as Error).message };
    }
  }, [texto, nome, sdr, cad, leads, origemLista]);
  const erro = erroArquivo || erroCsv;
  const okN = resultado?.seeds.length || 0;
  const ROT: Record<P.RelatorioLinha["status"], string> = {
    ok: "Pronto",
    invalido: "Telefone ou dado inválido",
    duplicado_arquivo: "Duplicado no arquivo",
    ja_existe: "Já existe na base",
  };
  return (
    <Modal title="Importar lista" description="CSV com nome, whatsapp, especialidade, cidade e origem. O arquivo é lido no seu navegador; nada sai daqui." onClose={fechar} wide>
      <div className="form-grid">
        <label>
          Nome da lista
          <input className="input" value={nome} onChange={(e) => setNome(e.target.value)} />
        </label>
        <label>
          SDR
          <select className="input" value={sdr} onChange={(e) => setSdr(e.target.value)}>
            <option value="rodizio">Rodízio entre as SDRs</option>
            {EQUIPE.filter((s) => s.papel === "sdr").map((s) => (
              <option key={s.id} value={s.id}>
                {s.nome}
              </option>
            ))}
          </select>
        </label>
        <label>
          Origem da lista
          <select className="input" value={origemLista} required onChange={(e) => setOrigemLista(e.target.value)} data-testid="origem-lista">
            <option value="">Escolha a origem</option>
            {ORIGENS_V2.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        </label>
        <label>
          Cadência
          <select className="input" value={cad} onChange={(e) => setCad(e.target.value)}>
            <option value="">Pela regra (padrão)</option>
            {cadencias.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>
        </label>
        <label className="sc-file pp-file">
          <FileUp size={18} />
          <span>
            <b>Escolher CSV</b>
            <small>{arquivo || "Exemplo em docs/exemplos/lista-ficticia.csv"}</small>
          </span>
          <input
            type="file"
            accept=".csv,text/csv,text/plain"
            data-testid="arquivo-lista"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              setArquivo(f.name);
              try {
                setTexto(await lerArquivo(f));
              } catch (err) {
                setErro((err as Error).message);
              }
            }}
          />
        </label>
        <label className="full">
          Ou cole o CSV
          <textarea className="input pp-csv" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={"nome,whatsapp,especialidade,cidade,origem\nMarina Solaterra,+55 83 90000-0101,Dermatologia,Campina Serena,Evento"} />
        </label>
      </div>
      {erro && (
        <p className="form-error" role="alert">
          <AlertCircle size={17} /> {erro}
        </p>
      )}
      {resultado && (
        <div className="sc-imp-prev">
          <p className="sc-imp-res" data-testid="resumo-lista">
            <b>
              {resultado.relatorio.length} linhas lidas, {okN} prontas para importar
            </b>
            . {resultado.relatorio.length - okN} ficam de fora.
          </p>
          <ul>
            {resultado.relatorio.map((r) => (
              <li key={r.linha} className={r.status === "ok" ? "" : "pend"}>
                <span className="sc-ck-i">{r.status === "ok" ? <Check /> : <X />}</span>
                <span>
                  <b>{r.nome}</b> <small>{r.whatsapp}</small>
                  <small className={r.status === "ok" ? "" : "sc-pend"}>
                    {ROT[r.status]}
                    {r.status !== "ok" ? `: ${r.motivo}` : r.sdr_id ? `, ${sdrNome(r.sdr_id)}` : ""}
                  </small>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="dialog-actions">
        <button className="btn" onClick={fechar}>
          Cancelar
        </button>
        <button className="btn primary" disabled={!okN} onClick={() => resultado && importar(resultado.seeds, nome.trim() || "Lista sem nome")}>
          <Upload size={15} /> Importar {okN || ""} leads
        </button>
      </div>
    </Modal>
  );
}
