/**
 * Aba Cadências: modelos, para quem valem e etapas com dia, canal, script e
 * horário. Arrastar ou Alt + setas reordenam; excluir tem Desfazer.
 * Autor: Pedro.
 */
import { useState, type DragEvent } from "react";
import { AlertCircle, GripVertical, MessageSquare, Phone, Mic, Plus, Trash2 } from "lucide-react";
import type { Lead } from "../modelo";
import { ETAPAS, ORIGENS, REGUA, SAIDAS } from "../config";
import * as C from "../regras/cadencias";
import type { Cadencia, ParaQuem } from "../regras/cadencias";
import { CANAIS, nomeCanal, type Papel, type Script } from "../regras/scripts";
import { Pill } from "./ui";

const ICONE = { mensagem: MessageSquare, ligacao: Phone, audio: Mic };
const ROTULO_TIPO: Record<ParaQuem["tipo"], string> = { funil: "Funil", etapa: "Etapa", origem: "Origem", lista: "Lista" };
const FUNIS = [
  { id: "principal", nome: "Mentoria" },
  { id: "reativacao", nome: "Reativação" },
];
const valoresDe = (tipo: ParaQuem["tipo"], listas: string[]) =>
  tipo === "funil"
    ? FUNIS
    : tipo === "etapa"
      ? [...ETAPAS, ...SAIDAS].map((e) => ({ id: e.id as string, nome: e.nome }))
      : tipo === "origem"
        ? ORIGENS.map((o) => ({ id: o, nome: o }))
        : listas.map((l) => ({ id: l, nome: l }));
const nomeValor = (p: ParaQuem, listas: string[]) => valoresDe(p.tipo, listas).find((v) => v.id === p.valor)?.nome || p.valor;

export function Cadencias({
  cadencias,
  alterar,
  atualizar,
  scripts,
  perfil,
  leads,
  listas = [],
}: {
  cadencias: Cadencia[];
  alterar: (next: Cadencia[], aviso: string) => void;
  atualizar: (next: Cadencia[]) => void;
  scripts: Script[];
  perfil: Papel;
  leads: Lead[];
  listas?: string[];
}) {
  const [selId, setSelId] = useState(cadencias[0]?.id);
  const [arrastando, setArrastando] = useState<number | null>(null);
  const [alvo, setAlvo] = useState<number | null>(null);
  const sel = cadencias.find((c) => c.id === selId) || cadencias[0];
  const edita = perfil === "gestor";
  const trocar = (c: Cadencia, aviso?: string) => {
    const next = cadencias.map((x) => (x.id === c.id ? c : x));
    if (aviso) alterar(next, aviso);
    else atualizar(next);
  };
  const ordenados = [...scripts].sort((a, b) => Number(b.status === "aprovado") - Number(a.status === "aprovado") || a.titulo.localeCompare(b.titulo));
  const avisos = sel ? C.avisosCadencia(sel, scripts) : [];
  const leadsDe = (c: Cadencia) => leads.filter((l) => !l.nao_contatar && C.cadenciaDoLead(l, cadencias)?.id === c.id).length;
  const mover = (de: number, para: number) => {
    if (!sel || para < 0 || para >= sel.etapas.length) return;
    trocar(C.moverEtapa(sel, de, para), "Ordem da cadência atualizada. Os dias continuam em ordem.");
    requestAnimationFrame(() =>
      document.querySelectorAll<HTMLButtonElement>('[data-testid="etapa-cadencia"] .cd-grip')[para]?.focus(),
    );
  };
  const soltar = (e: DragEvent, i: number) => {
    e.preventDefault();
    const de = arrastando ?? Number(e.dataTransfer.getData("text/plain"));
    setArrastando(null);
    setAlvo(null);
    if (Number.isFinite(de)) mover(de, i);
  };

  if (!sel)
    return (
      <div className="empty">
        Nenhuma cadência.{" "}
        {edita && (
          <button className="text-button" onClick={() => alterar([novaCadencia()], "Cadência criada.")}>
            Criar cadência
          </button>
        )}
      </div>
    );

  return (
    <div className="cd" data-testid="aba-cadencias">
      <aside className="cd-list" aria-label="Modelos de cadência">
        {cadencias.map((c) => (
          <button key={c.id} className={`cd-item ${c.id === sel.id ? "on" : ""}`} aria-current={c.id === sel.id ? "true" : undefined} onClick={() => setSelId(c.id)}>
            <b>{c.nome || "Cadência sem nome"}</b>
            <span>
              {c.etapas.length} {c.etapas.length === 1 ? "etapa" : "etapas"}, {c.etapas.length ? `até D${Math.max(...c.etapas.map((e) => e.dia))}` : "vazia"}
            </span>
            <span className="cd-n">{leadsDe(c)} leads agora{c.padrao ? ", padrão" : ""}</span>
          </button>
        ))}
        {edita && (
          <button
            className="btn"
            onClick={() => {
              const n = novaCadencia();
              alterar([...cadencias, n], "Cadência criada.");
              setSelId(n.id);
            }}
          >
            <Plus size={15} /> Nova cadência
          </button>
        )}
        <p className="sc-mini">
          A cadência sugere o momento e o script. Na versão real, envio e resposta são lidos do WhatsApp e a resposta do lead pausa a sequência sozinha.
        </p>
      </aside>
      <section className="panel cd-ed" aria-label={`Cadência ${sel.nome}`}>
        <div className="cd-head">
          <label className="cd-nome">
            <span className="sr-only">Nome da cadência</span>
            <input className="input" value={sel.nome} disabled={!edita} onChange={(e) => trocar({ ...sel, nome: e.target.value })} aria-label="Nome da cadência" />
          </label>
          {sel.padrao ? <Pill tone="green">Padrão</Pill> : null}
          {sel.gatilho === "no_show" && <Pill>Começa no no-show</Pill>}
        </div>
        {sel.descricao !== undefined && (
          <textarea
            className="input cd-desc"
            aria-label="Descrição"
            value={sel.descricao}
            disabled={!edita}
            onChange={(e) => trocar({ ...sel, descricao: e.target.value })}
          />
        )}
        <div className="cd-pq">
          <span className="cd-lbl">Para quem</span>
          {sel.para_quem.map((p, i) => (
            <span key={i} className="cd-chip">
              {ROTULO_TIPO[p.tipo]}: {nomeValor(p, listas)}
              {edita && (
                <button aria-label={`Remover ${ROTULO_TIPO[p.tipo]} ${nomeValor(p, listas)}`} onClick={() => trocar({ ...sel, para_quem: sel.para_quem.filter((_, k) => k !== i) }, "Regra removida.")}>
                  ×
                </button>
              )}
            </span>
          ))}
          {edita && <NovaRegra listas={listas} adicionar={(p) => trocar({ ...sel, para_quem: [...sel.para_quem, p] }, "Regra incluída.")} />}
          {!sel.para_quem.length && !sel.padrao && <span className="sc-mini">Sem regra: só vale quando a SDR escolhe.</span>}
        </div>
        {sel.abertura && (
          <div className="cd-abre">
            <span className="cd-lbl">Primeiro contato</span>
            <span>
              {nomeCanal(sel.abertura.canal)}, {scripts.find((s) => s.id === sel.abertura!.script_id)?.titulo || "sem script"}, {sel.abertura.horario}
            </span>
          </div>
        )}
        <ol className="cd-etapas" aria-label="Etapas da cadência">
          {sel.etapas.map((e, i) => {
            const Ic = ICONE[e.canal];
            const aviso = avisos.filter((a) => a.etapa === e.id);
            return (
              <li
                key={e.id}
                data-testid="etapa-cadencia"
                data-id={e.id}
                className={`cd-row ${arrastando === i ? "drag" : ""} ${alvo === i && arrastando !== i ? "alvo" : ""}`}
                onDragOver={(ev) => {
                  if (arrastando === null) return;
                  ev.preventDefault();
                  ev.dataTransfer.dropEffect = "move";
                  setAlvo(i);
                }}
                onDragLeave={() => setAlvo((a) => (a === i ? null : a))}
                onDrop={(ev) => soltar(ev, i)}
              >
                <button
                  className="cd-grip"
                  draggable={edita}
                  disabled={!edita}
                  aria-label={`Mover ${e.nome}, posição ${i + 1} de ${sel.etapas.length}. Alt e setas para mudar a ordem`}
                  title="Arraste ou use Alt + setas"
                  onDragStart={(ev) => {
                    ev.dataTransfer.effectAllowed = "move";
                    ev.dataTransfer.setData("text/plain", String(i));
                    setArrastando(i);
                  }}
                  onDragEnd={() => {
                    setArrastando(null);
                    setAlvo(null);
                  }}
                  onKeyDown={(ev) => {
                    if (!ev.altKey) return;
                    if (ev.key === "ArrowUp") {
                      ev.preventDefault();
                      mover(i, i - 1);
                    } else if (ev.key === "ArrowDown") {
                      ev.preventDefault();
                      mover(i, i + 1);
                    }
                  }}
                >
                  <GripVertical size={16} />
                </button>
                <label className="cd-dia">
                  <span className="sr-only">Dia</span>
                  <select className="input" value={e.dia} disabled={!edita} aria-label={`Dia de ${e.nome}`} onChange={(ev) => trocar(C.editarEtapa(sel, e.id, { dia: Number(ev.target.value) }))}>
                    {Array.from({ length: 31 }, (_, d) => (
                      <option key={d} value={d}>
                        D{d}
                      </option>
                    ))}
                  </select>
                </label>
                <input className="input cd-en" aria-label="Nome da etapa" value={e.nome} disabled={!edita} onChange={(ev) => trocar(C.editarEtapa(sel, e.id, { nome: ev.target.value }))} />
                <label className="cd-canal">
                  <Ic size={15} aria-hidden="true" />
                  <select className="input" aria-label={`Canal de ${e.nome}`} value={e.canal} disabled={!edita} onChange={(ev) => trocar(C.editarEtapa(sel, e.id, { canal: ev.target.value as typeof e.canal }))}>
                    {CANAIS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nome}
                      </option>
                    ))}
                  </select>
                </label>
                <select
                  className={`input cd-scr ${aviso.length ? "warn" : ""}`}
                  aria-label={`Script de ${e.nome}`}
                  value={e.script_id || ""}
                  disabled={!edita}
                  onChange={(ev) => trocar(C.editarEtapa(sel, e.id, { script_id: ev.target.value || null }))}
                >
                  <option value="">Sem script</option>
                  <optgroup label="Aprovados">
                    {ordenados
                      .filter((s) => s.status === "aprovado")
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.titulo}
                        </option>
                      ))}
                  </optgroup>
                  <optgroup label="Sem aprovação (não chegam à SDR)">
                    {ordenados
                      .filter((s) => s.status !== "aprovado")
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.titulo}
                        </option>
                      ))}
                  </optgroup>
                </select>
                <input type="time" className="input cd-hora" aria-label={`Horário sugerido de ${e.nome}`} value={e.horario} disabled={!edita} onChange={(ev) => trocar(C.editarEtapa(sel, e.id, { horario: ev.target.value }))} />
                {edita && (
                  <button className="icon-btn cd-del" aria-label={`Excluir ${e.nome}`} onClick={() => trocar(C.excluirEtapa(sel, e.id), `Etapa D${e.dia} excluída.`)}>
                    <Trash2 size={15} />
                  </button>
                )}
                {aviso.map((a) => (
                  <p key={a.texto} className="cd-warn" role="note">
                    <AlertCircle size={14} /> {a.texto}
                  </p>
                ))}
              </li>
            );
          })}
        </ol>
        {!sel.etapas.length && <div className="empty">Sem etapas. Os leads desta cadência voltam para a régua padrão ({REGUA.cadencia.map((d) => `D${d}`).join(", ")}).</div>}
        {avisos.filter((a) => !a.etapa).map((a) => (
          <p key={a.texto} className="cd-warn">
            <AlertCircle size={14} /> {a.texto}
          </p>
        ))}
        {C.avisosTroca(sel).map((a) => (
          <p key={a.texto} className="cd-warn" data-testid="aviso-troca">
            <AlertCircle size={14} /> {a.texto}
          </p>
        ))}
        <div className="cd-foot">
          {edita ? (
            <button className="btn" onClick={() => trocar(C.adicionarEtapa(sel), "Etapa incluída no fim da cadência.")}>
              <Plus size={15} /> Adicionar etapa
            </button>
          ) : (
            <span className="sc-mini">Só o gestor edita cadências.</span>
          )}
          <span className="sc-mini">
            Resposta do lead pausa a cadência. Com {REGUA.troca?.followupsSemResposta ?? 8} follow-ups sem resposta ou {REGUA.troca?.diasSemContato ?? 7} dias sem chamar, o lead vai para outra SDR; na segunda vez, vai para o Banco. Não contatar para tudo.
          </span>
        </div>
      </section>
    </div>
  );
}

function NovaRegra({ listas, adicionar }: { listas: string[]; adicionar: (p: ParaQuem) => void }) {
  const [tipo, setTipo] = useState<ParaQuem["tipo"]>("origem");
  const opcoes = valoresDe(tipo, listas);
  const [valor, setValor] = useState("");
  return (
    <span className="cd-nova">
      <select className="input" aria-label="Tipo de regra" value={tipo} onChange={(e) => { setTipo(e.target.value as ParaQuem["tipo"]); setValor(""); }}>
        {(Object.keys(ROTULO_TIPO) as ParaQuem["tipo"][]).map((t) => (
          <option key={t} value={t}>
            {ROTULO_TIPO[t]}
          </option>
        ))}
      </select>
      <select className="input" aria-label="Valor da regra" value={valor} onChange={(e) => setValor(e.target.value)}>
        <option value="">{opcoes.length ? "Escolha" : "Nenhuma lista importada"}</option>
        {opcoes.map((o) => (
          <option key={o.id} value={o.id}>
            {o.nome}
          </option>
        ))}
      </select>
      <button className="btn" disabled={!valor} onClick={() => { adicionar({ tipo, valor }); setValor(""); }}>
        Incluir
      </button>
    </span>
  );
}

let n = 0;
function novaCadencia(): Cadencia {
  const id = `cad-nova-${Date.now().toString(36)}${(++n).toString(36)}`;
  return {
    id,
    nome: "Nova cadência",
    descricao: "",
    para_quem: [],
    gatilho: "resposta",
    etapas: [{ id: `${id}-d1`, dia: 1, nome: "Follow-up D1", canal: "mensagem", script_id: "s-followup-d1", horario: "10:00" }],
  };
}
