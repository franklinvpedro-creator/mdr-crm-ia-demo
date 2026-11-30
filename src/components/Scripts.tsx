/**
 * Tela Scripts: biblioteca, editor com validação ao vivo, importação,
 * exportação, cobertura por etapa e aprovação pelo gestor.
 * Autor: Pedro.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  AlertCircle,
  Archive,
  Check,
  CircleDashed,
  Copy,
  Download,
  FileUp,
  History,
  MoreHorizontal,
  Plus,
  RotateCcw,
  Search,
  Send,
  Sparkles,
  ThumbsUp,
  Upload,
  X,
} from "lucide-react";
import type { Etapa, Lead } from "../modelo";
import { ETAPAS, SAIDAS, nomeEtapa } from "../config";
import * as S from "../regras/scripts";
import type { Script, Papel } from "../regras/scripts";
import { Modal, Pill } from "./ui";
import { baixar, copiar, lerArquivo } from "./area";

export const USUARIO: Record<Papel, string> = { gestor: "Caio Alvor", sdr: "Lia Venturi" };
export type MetricaResumo = { usos: number; resposta: number | null };

const TONS: Record<S.StatusScript, string> = {
  rascunho: "",
  em_validacao: "amber",
  aprovado: "green",
  arquivado: "",
};
const ETAPAS_TODAS = [...ETAPAS, ...SAIDAS.filter((s) => s.id !== "nao_contatar")];

/** Texto com as variáveis destacadas. `ctx` mostra o valor preenchido. */
export function Corpo({ texto, ctx, limite }: { texto: string; ctx?: Record<string, string>; limite?: number }) {
  const t = limite && texto.length > limite ? texto.slice(0, limite).trimEnd() + "…" : texto;
  return (
    <>
      {S.partes(t).map((p, i) =>
        p.variavel ? (
          ctx ? (
            ctx[p.variavel] ? (
              <mark key={i} className="sc-var cheia" title={`{{${p.variavel}}}`}>
                {ctx[p.variavel]}
              </mark>
            ) : (
              <mark key={i} className={`sc-var ${S.variavelConhecida(p.variavel) ? "falta" : "erro"}`}>
                {p.texto}
              </mark>
            )
          ) : (
            <mark key={i} className={`sc-var ${S.variavelConhecida(p.variavel) ? "" : "erro"}`}>
              {p.texto}
            </mark>
          )
        ) : (
          <span key={i}>{p.texto}</span>
        ),
      )}
    </>
  );
}

function StatusPill({ s }: { s: Script }) {
  const st = S.statusEmRevisao(s);
  return (
    <span className="sc-status-row">
      <Pill tone={TONS[s.status]}>{S.nomeStatus(s.status)}</Pill>
      {s.proposta && <Pill tone="amber">v{s.proposta.versao} {st === "em_validacao" ? "em validação" : "em rascunho"}</Pill>}
    </span>
  );
}

/* ================================================================== */
/*  Checklist de validação                                             */
/* ================================================================== */

export function Checklist({ v, compacto = false }: { v: S.Validacao; compacto?: boolean }) {
  const grupo = (titulo: string, itens: S.Achado[], tom: string, vazio: string, icone: ReactNode) => (
    <div className={`sc-ck-g ${tom}`}>
      <p className="sc-ck-h">
        {titulo} <span className="counter">{itens.length}</span>
      </p>
      {itens.length ? (
        <ul>
          {itens.map((a, i) => (
            <li key={a.regra + i}>
              <span className="sc-ck-i">{icone}</span>
              <span>
                <b>{a.rotulo}</b>
                {a.trecho && <q>{a.trecho}</q>}
                {!compacto && a.dica && <small>{a.dica}</small>}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="sc-ck-vazio">{vazio}</p>
      )}
    </div>
  );
  return (
    <div className="sc-ck" aria-live="polite">
      {grupo("Bloqueios", v.bloqueios, "bloq", "Nada impede a aprovação.", <AlertCircle />)}
      {grupo("Oportunidades", v.oportunidades, "op", "Nenhuma oportunidade apontada.", <CircleDashed />)}
      {grupo("Pontos fortes", v.fortes, "forte", "Ainda sem pontos fortes marcados.", <Check />)}
    </div>
  );
}

/* ================================================================== */
/*  Campo de corpo com variáveis destacadas                            */
/* ================================================================== */

function CampoCorpo({ valor, onChange }: { valor: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const fundo = useRef<HTMLDivElement>(null);
  const inserir = (v: string) => {
    const el = ref.current;
    const tok = `{{${v}}}`;
    if (!el) return onChange(valor + tok);
    const a = el.selectionStart,
      b = el.selectionEnd;
    onChange(valor.slice(0, a) + tok + valor.slice(b));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(a + tok.length, a + tok.length);
    });
  };
  return (
    <div className="sc-corpo">
      <div className="sc-hl">
        <div className="sc-hl-fundo" ref={fundo} aria-hidden="true">
          {S.partes(valor + "\n").map((p, i) =>
            p.variavel ? (
              <mark key={i} className={S.variavelConhecida(p.variavel) ? "" : "erro"}>
                {p.texto}
              </mark>
            ) : (
              <span key={i}>{p.texto}</span>
            ),
          )}
        </div>
        <textarea
          ref={ref}
          aria-label="Corpo do script"
          value={valor}
          spellCheck
          onChange={(e) => onChange(e.target.value)}
          onScroll={(e) => {
            if (fundo.current) fundo.current.scrollTop = (e.target as HTMLTextAreaElement).scrollTop;
          }}
          placeholder="Comece com uma pergunta aberta de dor ou desejo. Use {{nome}} para o nome do lead."
        />
      </div>
      <div className="sc-vars" aria-label="Inserir variável">
        {S.VARIAVEIS.map((v) => (
          <button type="button" key={v.id} className="sc-vchip" title={v.nome} onClick={() => inserir(v.id)}>
            {`{{${v.id}}}`}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ================================================================== */
/*  Editor (painel lateral)                                            */
/* ================================================================== */

type Rascunho = {
  titulo: string;
  categoria: S.Categoria;
  canal: S.Canal;
  etapas: Etapa[];
  objecao: string;
  dia: string;
  tags: string;
  corpo: string;
  variante: string;
};
const deScript = (s: Script): Rascunho => ({
  titulo: s.titulo,
  categoria: s.categoria,
  canal: s.canal,
  etapas: s.etapas,
  objecao: s.objecao || "",
  dia: s.dia !== undefined ? String(s.dia) : "",
  tags: s.tags.join(", "),
  corpo: S.corpoEmRevisao(s),
  variante: s.variante || "",
});

function Editor({
  script,
  novo,
  leads,
  perfil,
  salvar,
  fechar,
}: {
  script: Script;
  novo: boolean;
  leads: Lead[];
  perfil: Papel;
  salvar: (s: Script, aviso: string) => void;
  fechar: () => void;
}) {
  const [r, setR] = useState<Rascunho>(() => deScript(script));
  const [aba, setAba] = useState<"editar" | "historico">("editar");
  const [leadId, setLeadId] = useState(() => leads.find((l) => l.analise)?.id || leads[0]?.id);
  const [comentario, setComentario] = useState("");
  const [erro, setErro] = useState("");
  const quem = USUARIO[perfil];
  const preview = leads.find((l) => l.id === leadId) || leads[0];
  const ctx = useMemo(() => (preview ? S.contextoDoLead(preview) : {}), [preview]);
  const dia = r.dia.trim() === "" ? undefined : Number(r.dia);
  const atual: Script = {
    ...script,
    titulo: r.titulo,
    categoria: r.categoria,
    canal: r.canal,
    etapas: r.etapas,
    objecao: r.categoria === "objecao" ? r.objecao : undefined,
    dia,
    tags: r.tags.split(",").map((x) => x.trim()).filter(Boolean),
    corpo: r.corpo,
    variante: (r.variante || undefined) as S.Variante | undefined,
  };
  const v = S.validar(atual);
  const arquivado = script.status === "arquivado";
  const mudou = JSON.stringify(deScript(script)) !== JSON.stringify(r);
  const emRevisao = S.statusEmRevisao(script);
  const aplicar = (): Script =>
    S.editar(
      script,
      {
        titulo: atual.titulo.trim() || "Script sem título",
        categoria: atual.categoria,
        canal: atual.canal,
        etapas: atual.etapas,
        objecao: atual.objecao,
        dia: atual.dia,
        tags: atual.tags,
        corpo: atual.corpo,
        variante: atual.variante,
      },
      quem,
    );
  const tentar = (f: () => void) => {
    try {
      setErro("");
      f();
    } catch (e) {
      setErro((e as Error).message);
    }
  };
  const set = <K extends keyof Rascunho>(k: K, val: Rascunho[K]) => setR((x) => ({ ...x, [k]: val }));
  const tituloPainel = novo ? "Novo script" : arquivado ? "Script arquivado" : "Editar script";
  const aprovadoComEdicao = script.status === "aprovado" && r.corpo !== script.corpo;

  return (
    <Dialog.Root open onOpenChange={(o) => !o && fechar()}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="sc-drawer" data-testid="editor-script">
          <header className="sc-dh">
            <div>
              <Dialog.Title asChild>
                <h2>{tituloPainel}</h2>
              </Dialog.Title>
              <Dialog.Description className="sc-dh-s">
                {novo ? "Entra como rascunho." : <>Versão {script.versao} em uso. </>}
                {!novo && <StatusPill s={script} />}
              </Dialog.Description>
            </div>
            <Dialog.Close className="icon-btn" aria-label="Fechar editor">
              <X size={18} />
            </Dialog.Close>
          </header>
          <div className="tabbar sc-dtabs" role="tablist">
            <button role="tab" aria-selected={aba === "editar"} className={aba === "editar" ? "active" : ""} onClick={() => setAba("editar")}>
              Texto e validação
            </button>
            <button role="tab" aria-selected={aba === "historico"} className={aba === "historico" ? "active" : ""} onClick={() => setAba("historico")}>
              <History size={15} /> Histórico <span className="counter">{script.historico.length}</span>
            </button>
          </div>
          {aba === "historico" ? (
            <Historico s={script} />
          ) : (
            <div className="sc-dbody">
              <div className="sc-dform">
                <div className="form-grid">
                  <label className="full">
                    Título
                    <input className="input" value={r.titulo} disabled={arquivado} onChange={(e) => set("titulo", e.target.value)} placeholder="Ex.: Follow-up D3 com caso" />
                  </label>
                  <label>
                    Categoria
                    <select className="input" value={r.categoria} disabled={arquivado} onChange={(e) => set("categoria", e.target.value as S.Categoria)}>
                      {S.CATEGORIAS.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.nome}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Canal
                    <select className="input" value={r.canal} disabled={arquivado} onChange={(e) => set("canal", e.target.value as S.Canal)}>
                      {S.CANAIS.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.nome}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Variante
                    <select className="input" value={r.variante} disabled={arquivado} onChange={(e) => set("variante", e.target.value)} data-testid="script-variante">
                      <option value="">Sem variante</option>
                      {S.VARIANTES.map((v) => (
                        <option key={v} value={v}>
                          Variante {v}
                        </option>
                      ))}
                    </select>
                  </label>
                  {r.categoria === "objecao" && (
                    <label>
                      Objeção
                      <select className="input" value={r.objecao} disabled={arquivado} onChange={(e) => set("objecao", e.target.value)}>
                        <option value="">Escolha</option>
                        {S.OBJECOES.map((o) => (
                          <option key={o}>{o}</option>
                        ))}
                      </select>
                    </label>
                  )}
                  {r.categoria === "follow_up" && (
                    <label>
                      Dia da cadência
                      <select className="input" value={r.dia} disabled={arquivado} onChange={(e) => set("dia", e.target.value)}>
                        <option value="">Qualquer</option>
                        {[0, 1, 2, 3, 5, 7, 10, 14, 21, 30].map((d) => (
                          <option key={d} value={d}>
                            D{d}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <fieldset className="full sc-etapas">
                    <legend>Etapas onde serve</legend>
                    {ETAPAS_TODAS.map((e) => (
                      <label key={e.id} className={`sc-echip ${r.etapas.includes(e.id) ? "on" : ""}`}>
                        <input
                          type="checkbox"
                          disabled={arquivado}
                          checked={r.etapas.includes(e.id)}
                          onChange={(ev) =>
                            set("etapas", ev.target.checked ? [...r.etapas, e.id] : r.etapas.filter((x) => x !== e.id))
                          }
                        />
                        {e.nome}
                      </label>
                    ))}
                  </fieldset>
                  <div className="full sc-field">
                    <span className="sc-field-l">
                      Corpo
                      <span className={`sc-count ${r.canal === "mensagem" && r.corpo.length > 500 ? "over" : ""}`}>
                        {r.corpo.length} caracteres{r.canal === "mensagem" ? " de 500" : ""}
                      </span>
                    </span>
                    {arquivado ? (
                      <p className="sc-preview">
                        <Corpo texto={r.corpo} />
                      </p>
                    ) : (
                      <CampoCorpo valor={r.corpo} onChange={(x) => set("corpo", x)} />
                    )}
                  </div>
                  <label className="full">
                    Etiquetas, separadas por vírgula
                    <input className="input" value={r.tags} disabled={arquivado} onChange={(e) => set("tags", e.target.value)} />
                  </label>
                </div>
                <div className="sc-prev-box">
                  <div className="sc-prev-h">
                    <b>Prévia com um lead fictício</b>
                    <select className="input" aria-label="Lead da prévia" value={leadId} onChange={(e) => setLeadId(e.target.value)}>
                      {leads.slice(0, 24).map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.nome}, {nomeEtapa(l.etapa).toLowerCase()}
                        </option>
                      ))}
                    </select>
                  </div>
                  <p className="sc-bubble" data-testid="previa-script">
                    <Corpo texto={r.corpo || " "} ctx={ctx} />
                  </p>
                  {S.preencher(r.corpo, ctx).faltando.length > 0 && (
                    <p className="sc-mini">
                      Sem dado para {S.preencher(r.corpo, ctx).faltando.map((x) => `{{${x}}}`).join(", ")}. Na conversa, a SDR preenche antes de registrar.
                    </p>
                  )}
                </div>
              </div>
              <aside className="sc-dside" aria-label="Checklist de validação">
                <h3>Checklist de validação</h3>
                <p className="sc-mini">Atualiza enquanto você escreve. Só bloqueios impedem aprovar.</p>
                <Checklist v={v} />
                {(script.comentarios || []).length > 0 && (
                  <div className="sc-coms">
                    <h3>Comentários do gestor</h3>
                    {script.comentarios!.map((c, i) => (
                      <p key={i} className="sc-com">
                        <b>v{c.versao}</b> {c.texto}
                        <small>{c.autor}</small>
                      </p>
                    ))}
                  </div>
                )}
                {perfil === "gestor" && !novo && !arquivado && (
                  <label className="sc-com-in">
                    Comentário para esta versão
                    <textarea className="input" value={comentario} onChange={(e) => setComentario(e.target.value)} placeholder="O que manter, o que ajustar." />
                  </label>
                )}
              </aside>
            </div>
          )}
          {erro && (
            <p className="form-error sc-err" role="alert">
              <AlertCircle size={17} /> {erro}
            </p>
          )}
          <footer className="sc-dfoot">
            {aprovadoComEdicao && (
              <span className="sc-mini sc-foot-note">A versão {script.versao} continua em uso até a nova ser aprovada.</span>
            )}
            <span className="sc-grow" />
            {arquivado ? (
              perfil === "gestor" && (
                <button className="btn" onClick={() => tentar(() => salvar(S.restaurar(script, perfil), "Script restaurado como rascunho."))}>
                  <RotateCcw size={15} /> Restaurar
                </button>
              )
            ) : (
              <>
                {perfil === "gestor" && !novo && (
                  <button className="btn subtle" onClick={() => tentar(() => salvar(S.arquivar(script, perfil), "Script arquivado. Não aparece mais para as SDRs."))}>
                    <Archive size={15} /> Arquivar
                  </button>
                )}
                {perfil === "gestor" && emRevisao === "em_validacao" && (
                  <button
                    className="btn"
                    onClick={() =>
                      tentar(() => salvar(S.devolver(mudou ? aplicar() : script, perfil, quem, comentario), "Devolvido para ajuste, com o seu comentário."))
                    }
                    disabled={!comentario.trim()}
                    title={comentario.trim() ? undefined : "Escreva o comentário para devolver"}
                  >
                    Devolver para ajuste
                  </button>
                )}
                <button
                  className="btn"
                  disabled={!mudou && !novo}
                  onClick={() => tentar(() => salvar(aplicar(), aprovadoComEdicao ? "Nova versão salva como rascunho. A anterior continua em uso." : "Script salvo."))}
                >
                  Salvar
                </button>
                {(emRevisao === "rascunho" || aprovadoComEdicao) && (
                  <button
                    className="btn primary"
                    onClick={() => tentar(() => salvar(S.enviarParaValidacao(aplicar()), "Enviado para validação do gestor."))}
                  >
                    <Send size={15} /> Enviar para validação
                  </button>
                )}
                {perfil === "gestor" && emRevisao === "em_validacao" && !aprovadoComEdicao && (
                  <button
                    className="btn primary"
                    disabled={v.bloqueios.length > 0}
                    title={v.bloqueios.length ? "Resolva os bloqueios antes de aprovar" : undefined}
                    onClick={() =>
                      tentar(() =>
                        salvar(S.aprovar(mudou ? aplicar() : script, perfil, quem, undefined, comentario || undefined), "Script aprovado. Já aparece para as SDRs."),
                      )
                    }
                  >
                    <ThumbsUp size={15} /> Aprovar
                  </button>
                )}
              </>
            )}
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Historico({ s }: { s: Script }) {
  const versoes = [...s.historico, ...(s.proposta ? [s.proposta] : [])].sort((a, b) => b.versao - a.versao);
  const [sel, setSel] = useState(versoes[0]?.versao ?? s.versao);
  const atual = versoes.find((v) => v.versao === sel);
  const anterior = versoes.find((v) => v.versao < sel);
  if (!versoes.length)
    return (
      <div className="sc-dbody">
        <div className="empty">Ainda sem versões aprovadas. A primeira aprovação abre o histórico.</div>
      </div>
    );
  return (
    <div className="sc-dbody sc-hist">
      <ul className="sc-vlist">
        {versoes.map((v) => (
          <li key={v.versao}>
            <button className={sel === v.versao ? "on" : ""} onClick={() => setSel(v.versao)}>
              <b>Versão {v.versao}</b>
              <span>
                {v.versao === s.versao && s.status === "aprovado" ? "Em uso" : s.proposta?.versao === v.versao ? "Em revisão" : "Anterior"}
              </span>
              <small>{v.autor}</small>
            </button>
          </li>
        ))}
      </ul>
      <div className="sc-diff">
        <p className="sc-mini">{anterior ? `Mudanças da versão ${anterior.versao} para a ${sel}.` : `Primeira versão.`}</p>
        <pre aria-label="Diferença por linha">
          {(anterior ? S.diffLinhas(anterior.corpo, atual!.corpo) : atual!.corpo.split("\n").map((t) => ({ tipo: "igual" as const, texto: t }))).map((d, i) => (
            <span key={i} className={`sc-d ${d.tipo}`}>
              <i aria-hidden="true">{d.tipo === "mais" ? "+" : d.tipo === "menos" ? "−" : " "}</i>
              <span className="sr-only">{d.tipo === "mais" ? "Linha nova: " : d.tipo === "menos" ? "Linha removida: " : ""}</span>
              {d.texto || " "}
            </span>
          ))}
        </pre>
        {atual?.comentario && <p className="sc-com">{atual.comentario}</p>}
        {(s.comentarios || [])
          .filter((c) => c.versao === sel)
          .map((c, i) => (
            <p className="sc-com" key={i}>
              {c.texto}
              <small>{c.autor}</small>
            </p>
          ))}
      </div>
    </div>
  );
}

/* ================================================================== */
/*  Importar e exportar                                                */
/* ================================================================== */

function Importar({ fechar, importar, autor }: { fechar: () => void; importar: (ss: Script[]) => void; autor: string }) {
  const [texto, setTexto] = useState("");
  const [nome, setNome] = useState("");
  const [lidos, setLidos] = useState<S.Lido[] | null>(null);
  const [erro, setErro] = useState("");
  const ler = (t: string, n: string) => {
    try {
      setErro("");
      setLidos(S.lerImportacao(t, n, autor));
    } catch (e) {
      setLidos(null);
      setErro((e as Error).message);
    }
  };
  return (
    <Modal title="Subir scripts" description="Cole o texto ou escolha um arquivo .md, .txt ou .json. O arquivo é lido no seu navegador; nada é enviado." onClose={fechar} wide>
      <div className="sc-imp">
        <label className="sc-file">
          <FileUp size={18} />
          <span>
            <b>Escolher arquivo</b>
            <small>{nome || "Modelo em docs/MODELO-SCRIPTS.md"}</small>
          </span>
          <input
            type="file"
            accept=".md,.txt,.json,text/markdown,text/plain,application/json"
            data-testid="arquivo-scripts"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              setNome(f.name);
              try {
                const t = await lerArquivo(f);
                setTexto(t);
                ler(t, f.name);
              } catch (err) {
                setErro((err as Error).message);
              }
            }}
          />
        </label>
        <label className="sc-paste">
          Ou cole o texto
          <textarea
            className="input"
            value={texto}
            onChange={(e) => {
              setTexto(e.target.value);
              setLidos(null);
            }}
            placeholder={"---\ntitulo: Follow-up D3\ncategoria: follow_up\ncanal: mensagem\netapas: contatado\n---\n{{nome}}, separei um caso de {{especialidade}}…"}
          />
        </label>
        <button className="btn" disabled={!texto.trim()} onClick={() => ler(texto, nome)}>
          Ler texto
        </button>
      </div>
      {erro && (
        <p className="form-error" role="alert">
          <AlertCircle size={17} /> {erro}
        </p>
      )}
      {lidos && (
        <div className="sc-imp-prev">
          <p className="sc-imp-res" data-testid="resumo-importacao">
            <b>{S.resumoImportacao(lidos)}</b>. Tudo entra como “em validação”; nada entra aprovado.
          </p>
          <ul>
            {lidos.map((l, i) => (
              <li key={i} className={l.pendencias.length ? "pend" : ""}>
                <span className="sc-ck-i">{l.pendencias.length ? <AlertCircle /> : <Check />}</span>
                <span>
                  <b>{l.script.titulo}</b> <small>{S.nomeCategoria(l.script.categoria)}, {S.nomeCanal(l.script.canal).toLowerCase()}</small>
                  {l.pendencias.length > 0 && <small className="sc-pend">{l.pendencias.join(". ")}.</small>}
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
        <button className="btn primary" disabled={!lidos?.length} onClick={() => lidos && importar(lidos.map((l) => l.script))}>
          <Upload size={15} /> Importar {lidos?.length || ""} {lidos?.length === 1 ? "script" : "scripts"}
        </button>
      </div>
    </Modal>
  );
}

function Exportar({ scripts, fechar, avisar }: { scripts: Script[]; fechar: () => void; avisar: (t: string, erro?: boolean) => void }) {
  const [formato, setFormato] = useState<"json" | "md">("json");
  const texto = formato === "json" ? S.exportarJson(scripts) : S.exportarMd(scripts);
  return (
    <Modal title="Exportar biblioteca" description={`${scripts.length} scripts. O arquivo é gerado aqui mesmo, sem conexão.`} onClose={fechar} wide>
      <div className="sc-seg" role="radiogroup" aria-label="Formato">
        {(["json", "md"] as const).map((f) => (
          <button key={f} role="radio" aria-checked={formato === f} className={formato === f ? "on" : ""} onClick={() => setFormato(f)}>
            .{f}
          </button>
        ))}
      </div>
      <textarea className="input sc-export" readOnly value={texto} aria-label="Conteúdo exportado" onFocus={(e) => e.target.select()} />
      <p className="sc-mini">Se o download não funcionar neste navegador, copie o texto acima.</p>
      <div className="dialog-actions">
        <button
          className="btn"
          onClick={async () => avisar((await copiar(texto)) ? "Texto copiado." : "Não deu para copiar. Selecione o texto e use Ctrl C.", false)}
        >
          <Copy size={15} /> Copiar
        </button>
        <button
          className="btn primary"
          onClick={() => {
            const ok = baixar(`scripts-mdr.${formato}`, texto, formato === "json" ? "application/json" : "text/markdown");
            avisar(ok ? `Arquivo scripts-mdr.${formato} baixado.` : "O navegador bloqueou o download. Copie o texto.", !ok);
          }}
        >
          <Download size={15} /> Baixar .{formato}
        </button>
      </div>
    </Modal>
  );
}

/* ================================================================== */
/*  Cobertura                                                          */
/* ================================================================== */

function Cobertura({ scripts, criar }: { scripts: Script[]; criar: (base: Partial<Script>) => void }) {
  const c = S.cobertura(scripts);
  return (
    <section className="panel sc-cob" aria-label="Cobertura por etapa">
      <div className="panel-head">
        <div>
          <h2>Cobertura</h2>
          <p>Scripts aprovados por etapa e categoria. Os quadros com borda são esperados pelo processo.</p>
        </div>
        <Pill tone={c.lacunas.length ? "amber" : "green"}>
          {c.lacunas.length ? `${c.lacunas.length} lacunas` : "Sem lacunas"}
        </Pill>
      </div>
      <div className="sc-cob-grid">
        <div className="table-scroll">
          <table className="sc-mat">
            <thead>
              <tr>
                <th scope="col">Etapa</th>
                {S.CATEGORIAS.map((k) => (
                  <th key={k.id} scope="col">
                    {k.nome}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {c.matriz.map((row) => (
                <tr key={row.etapa}>
                  <th scope="row">{nomeEtapa(row.etapa)}</th>
                  {row.celulas.map((cel) => (
                    <td
                      key={cel.categoria}
                      className={`${cel.exigida ? "exig" : ""} ${cel.n ? "tem" : cel.exigida ? "falta" : ""}`}
                      title={`${nomeEtapa(row.etapa)}, ${S.nomeCategoria(cel.categoria)}: ${cel.n} aprovado(s)`}
                    >
                      {cel.n || (cel.exigida ? "0" : "")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className="sc-lac" aria-label="Lacunas">
          {c.lacunas.map((l) => (
            <li key={l.texto}>
              <span>{l.texto}</span>
              <button
                className="text-button"
                onClick={() =>
                  criar({
                    categoria: l.categoria,
                    etapas: l.etapa ? [l.etapa] : ["respondido", "qualificacao"],
                    objecao: l.objecao,
                    titulo: l.objecao ? `Objeção: ${l.objecao}` : "",
                  })
                }
              >
                <Plus size={14} /> Criar script
              </button>
            </li>
          ))}
          {!c.lacunas.length && <li>Todas as etapas e objeções têm script aprovado.</li>}
        </ul>
      </div>
    </section>
  );
}

/* ================================================================== */
/*  Card                                                               */
/* ================================================================== */

function Card({
  s,
  abrir,
  acoes,
  metrica,
}: {
  s: Script;
  abrir: () => void;
  acoes: { rotulo: string; rodar: () => void; icone: ReactNode; desabilitado?: boolean }[];
  metrica?: MetricaResumo;
}) {
  const [menu, setMenu] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menu) return;
    const f = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setMenu(false);
    const k = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    document.addEventListener("mousedown", f);
    document.addEventListener("keydown", k);
    return () => {
      document.removeEventListener("mousedown", f);
      document.removeEventListener("keydown", k);
    };
  }, [menu]);
  const bloqueios = S.validar({ ...s, corpo: S.corpoEmRevisao(s) }).bloqueios.length;
  return (
    <article className={`sc-card ${s.status}`} data-testid={`script-${s.id}`}>
      <header>
        <span className="sc-cat">{S.nomeCategoria(s.categoria)}{s.objecao ? `: ${s.objecao}` : ""}{s.dia !== undefined ? `, D${s.dia}` : ""}</span>
        <div className="sc-menu-wrap" ref={ref}>
          <button className="icon-btn" aria-label={`Ações do script ${s.titulo}`} aria-expanded={menu} onClick={() => setMenu(!menu)}>
            <MoreHorizontal size={17} />
          </button>
          {menu && (
            <div className="sc-menu" role="menu">
              {acoes.map((a) => (
                <button
                  role="menuitem"
                  key={a.rotulo}
                  disabled={a.desabilitado}
                  onClick={() => {
                    setMenu(false);
                    a.rodar();
                  }}
                >
                  {a.icone} {a.rotulo}
                </button>
              ))}
            </div>
          )}
        </div>
      </header>
      <button className="sc-card-b" onClick={abrir}>
        <h3>{s.titulo}</h3>
        <p className="sc-prev">
          <Corpo texto={s.corpo} limite={170} />
        </p>
      </button>
      <footer>
        <StatusPill s={s} />
        {bloqueios > 0 && s.status !== "arquivado" && (
          <Pill tone="red">
            <AlertCircle /> {bloqueios} bloqueio{bloqueios > 1 ? "s" : ""}
          </Pill>
        )}
        <span className="sc-meta">
          v{s.versao}
          {s.variante && <span data-testid={`variante-${s.id}`}>Variante {s.variante}</span>}
          <span>{S.nomeCanal(s.canal)}</span>
          {metrica && metrica.usos > 0 && (
            <span>
              {metrica.usos} usos{metrica.resposta !== null ? `, ${Math.round(metrica.resposta)}% resposta` : ""}
            </span>
          )}
        </span>
      </footer>
    </article>
  );
}

/* ================================================================== */
/*  Biblioteca                                                         */
/* ================================================================== */

/** Último pedido de "novo script" já aberto (sobrevive à troca de aba). */
let ultimoNovoAberto = 0;
export function Biblioteca({
  scripts,
  alterar,
  leads,
  perfil,
  avisar,
  metricas,
  abrirId,
  novoBase,
}: {
  scripts: Script[];
  alterar: (next: Script[], aviso: string) => void;
  leads: Lead[];
  perfil: Papel;
  avisar: (t: string, erro?: boolean) => void;
  metricas?: Map<string, MetricaResumo>;
  abrirId?: string | null;
  novoBase?: { base: Partial<Script>; n: number } | null;
}) {
  const [busca, setBusca] = useState("");
  const [cat, setCat] = useState("todas");
  const [etapa, setEtapa] = useState("todas");
  const [canal, setCanal] = useState("todos");
  const [status, setStatus] = useState("ativos");
  const [editando, setEditando] = useState<{ s: Script; novo: boolean } | null>(null);
  const [modal, setModal] = useState<"importar" | "exportar" | "rascunho" | null>(null);
  const [cobOpen, setCobOpen] = useState(true);
  const quem = USUARIO[perfil];
  useEffect(() => {
    if (!abrirId) return;
    const s = scripts.find((x) => x.id === abrirId.split("#")[0]);
    if (s) setEditando({ s, novo: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abrirId]);
  useEffect(() => {
    // Abre o editor uma vez por pedido: voltar à aba não reabre um script já descartado.
    if (novoBase && novoBase.n !== ultimoNovoAberto) {
      ultimoNovoAberto = novoBase.n;
      setEditando({ s: S.novoScript(quem, novoBase.base), novo: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [novoBase?.n]);
  const norm = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const lista = scripts.filter(
    (s) =>
      (cat === "todas" || s.categoria === cat) &&
      (etapa === "todas" || s.etapas.includes(etapa as Etapa)) &&
      (canal === "todos" || s.canal === canal) &&
      (status === "todos" ? true : status === "ativos" ? s.status !== "arquivado" : status === "revisao" ? S.statusEmRevisao(s) === "em_validacao" : s.status === status) &&
      (!busca || norm(`${s.titulo} ${s.corpo} ${s.tags.join(" ")} ${s.objecao || ""}`).includes(norm(busca))),
  );
  const emValidacao = scripts.filter((s) => S.statusEmRevisao(s) === "em_validacao").length;
  const salvar = (s: Script, aviso: string) => {
    const existe = scripts.some((x) => x.id === s.id);
    alterar(existe ? scripts.map((x) => (x.id === s.id ? s : x)) : [s, ...scripts], aviso);
    setEditando(null);
  };
  const criar = (base: Partial<Script> = {}) => setEditando({ s: S.novoScript(quem, base), novo: true });
  const acoesDe = (s: Script) => [
    { rotulo: "Abrir", icone: <Search size={15} />, rodar: () => setEditando({ s, novo: false }) },
    {
      rotulo: "Duplicar como rascunho",
      icone: <Copy size={15} />,
      rodar: () =>
        salvar(
          { ...S.novoScript(quem), titulo: `${s.titulo} (cópia)`, categoria: s.categoria, canal: s.canal, etapas: s.etapas, objecao: s.objecao, dia: s.dia, tags: s.tags, corpo: S.corpoEmRevisao(s) },
          "Cópia criada como rascunho.",
        ),
    },
    ...(S.statusEmRevisao(s) === "rascunho" && s.status !== "arquivado"
      ? [{ rotulo: "Enviar para validação", icone: <Send size={15} />, rodar: () => salvar(S.enviarParaValidacao(s), "Enviado para validação do gestor.") }]
      : []),
    ...(perfil === "gestor"
      ? s.status === "arquivado"
        ? [{ rotulo: "Restaurar", icone: <RotateCcw size={15} />, rodar: () => salvar(S.restaurar(s, perfil), "Script restaurado como rascunho.") }]
        : [{ rotulo: "Arquivar", icone: <Archive size={15} />, rodar: () => salvar(S.arquivar(s, perfil), "Script arquivado.") }]
      : []),
  ];
  return (
    <>
      <div className="sc-actions-row">
        <div className="toolbar sc-toolbar">
          <label className="search">
            Buscar
            <div>
              <Search size={15} />
              <input aria-label="Buscar script" placeholder="Título, texto ou etiqueta" value={busca} onChange={(e) => setBusca(e.target.value)} />
            </div>
          </label>
          <label>
            Categoria
            <select aria-label="Filtrar categoria" value={cat} onChange={(e) => setCat(e.target.value)}>
              <option value="todas">Todas</option>
              {S.CATEGORIAS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>
          </label>
          <label>
            Etapa
            <select aria-label="Filtrar etapa" value={etapa} onChange={(e) => setEtapa(e.target.value)}>
              <option value="todas">Todas</option>
              {ETAPAS_TODAS.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nome}
                </option>
              ))}
            </select>
          </label>
          <label>
            Canal
            <select aria-label="Filtrar canal" value={canal} onChange={(e) => setCanal(e.target.value)}>
              <option value="todos">Todos</option>
              {S.CANAIS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>
          </label>
          <label>
            Situação
            <select aria-label="Filtrar situação" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="ativos">Sem os arquivados</option>
              <option value="revisao">Esperando validação</option>
              {S.STATUS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nome}
                </option>
              ))}
              <option value="todos">Todos</option>
            </select>
          </label>
        </div>
        <div className="sc-btns">
          <button className="btn" onClick={() => setModal("importar")}>
            <Upload size={15} /> Subir scripts
          </button>
          <button className="btn" onClick={() => setModal("exportar")}>
            <Download size={15} /> Exportar
          </button>
          <button className="btn sc-ia" onClick={() => setModal("rascunho")}>
            <Sparkles size={15} /> Rascunho do playbook
          </button>
          <button className="btn primary" onClick={() => criar()}>
            <Plus size={15} /> Novo script
          </button>
        </div>
      </div>
      {emValidacao > 0 && (
        <button className="sc-banner" onClick={() => setStatus("revisao")}>
          <AlertCircle size={16} />
          {emValidacao} {emValidacao === 1 ? "script espera" : "scripts esperam"} validação do gestor.
          <span>Ver</span>
        </button>
      )}
      <div className="sc-grid" aria-label="Biblioteca de scripts">
        {lista.map((s) => (
          <Card key={s.id} s={s} abrir={() => setEditando({ s, novo: false })} acoes={acoesDe(s)} metrica={metricas?.get(s.id)} />
        ))}
        {!lista.length && (
          <div className="empty sc-empty">
            Nenhum script com esses filtros.{" "}
            <button className="text-button" onClick={() => criar(cat !== "todas" ? { categoria: cat as S.Categoria } : {})}>
              Criar script
            </button>
          </div>
        )}
      </div>
      <details className="sc-cob-wrap" open={cobOpen} onToggle={(e) => setCobOpen((e.target as HTMLDetailsElement).open)}>
        <summary>Cobertura por etapa e lacunas</summary>
        <Cobertura scripts={scripts} criar={criar} />
      </details>
      {editando && (
        <Editor
          key={editando.s.id + editando.s.versao + S.statusEmRevisao(editando.s)}
          script={editando.s}
          novo={editando.novo}
          leads={leads}
          perfil={perfil}
          salvar={salvar}
          fechar={() => setEditando(null)}
        />
      )}
      {modal === "importar" && (
        <Importar
          autor={quem}
          fechar={() => setModal(null)}
          importar={(novos) => {
            const ids = new Set(scripts.map((s) => s.id));
            const unicos = novos.map((s) => (ids.has(s.id) ? { ...s, id: s.id + "-imp" } : s));
            alterar([...unicos, ...scripts], `${novos.length} ${novos.length === 1 ? "script importado" : "scripts importados"} em validação.`);
            setStatus("revisao");
            setModal(null);
          }}
        />
      )}
      {modal === "exportar" && <Exportar scripts={scripts} fechar={() => setModal(null)} avisar={avisar} />}
      {modal === "rascunho" && (
        <Modal
          title="Rascunho do playbook"
          description="Monta um rascunho com as regras do MDR para a categoria. Ele nasce rascunho e passa pela validação. Na versão real, a IA gera no servidor."
          onClose={() => setModal(null)}
        >
          <div className="sc-rasc">
            {S.CATEGORIAS.map((c) => (
              <button
                key={c.id}
                className="btn"
                onClick={() => {
                  setModal(null);
                  setEditando({ s: S.rascunhoPlaybook(c.id, quem), novo: true });
                }}
              >
                {c.nome}
              </button>
            ))}
          </div>
        </Modal>
      )}
    </>
  );
}
