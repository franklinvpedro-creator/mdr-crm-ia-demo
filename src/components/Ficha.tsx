import { useState } from "react";
import { Sparkles, Pencil, Check, ArrowRight, ShieldCheck } from "lucide-react";
import type { Lead, Fatos } from "../modelo";
import { nomeEtapa, QUALIDADE, RESULTADOS, ORIGENS, EQUIPE } from "../config";
import { fatosEfetivos, horas } from "../regras/motor";
import {
  ROTULOS_FORMULARIO,
  SITUACOES_ATENDIMENTO,
  nomeAtendimento,
} from "../regras/qualificacao";
import { Pill, Quote, Modal, data, pct, tempo } from "./ui";
export const BANT: Record<string, string> = {
  orcamento: "Orçamento",
  decisor: "Decisor",
  necessidade: "Necessidade",
  prazo: "Prazo",
};
export function vazio(): Fatos {
  return {
    bant: Object.fromEntries(
      Object.keys(BANT).map((k) => [
        k,
        {
          status: "nao_colhido",
          resumo: "",
          validado_na_conversa: false,
          trecho: "",
        },
      ]),
    ) as Fatos["bant"],
    decisores: [],
    dor: { texto: "", trecho: "" },
    desejo: { texto: "", trecho: "" },
    objecoes: [],
    especialidade: "",
    cidade: "",
    quem_indicou: { nome: "", trecho: "" },
    proximo_passo: { acao: "", data: "", trecho: "" },
  };
}
export function Ficha({
  lead,
  aceitar,
  trocar,
  editar,
}: {
  lead: Lead;
  aceitar: () => void;
  trocar: () => void;
  editar: () => void;
}) {
  const [tab, setTab] = useState("fatos");
  const f = fatosEfetivos(lead) || vazio();
  const edited = (field: string) =>
    lead.edicoes[field] ? (
      <span className="edited">
        Editado pela SDR · {lead.edicoes[field].autor}
      </span>
    ) : null;
  const qualidade = [...(lead.analise?.qualidade || [])];
  const velocidade = lead.primeiro_contato
    ? horas(lead.created_at, lead.primeiro_contato) * 60
    : null;
  const vi = qualidade.findIndex((x) => x.item === "velocidade");
  if (vi >= 0)
    qualidade[vi] = {
      item: "velocidade",
      resultado:
        velocidade === null
          ? "nao_se_aplica"
          : velocidade <= 5
            ? "fez"
            : "parcial",
      observacao:
        velocidade === null
          ? "Ainda sem primeiro contato."
          : `Primeiro contato em ${tempo(velocidade / 60)}. Calculado pelos eventos.`,
      trecho: `Entrada ${data(lead.created_at)}; contato ${data(lead.primeiro_contato)}.`,
    };
  return (
    <>
      <div className="pane-head">
        <div>
          <h2>Ficha do lead</h2>
          <small>O que a conversa comprova</small>
        </div>
        <button className="icon-btn" aria-label="Editar ficha" onClick={editar}>
          <Pencil size={16} />
        </button>
      </div>
      <div className="ficha-tabs">
        {["fatos", "qualidade", "formulário"].map((t) => (
          <button
            key={t}
            className={tab === t ? "active" : ""}
            onClick={() => setTab(t)}
          >
            {t === "fatos"
              ? "Fatos"
              : t === "qualidade"
                ? "Conversa"
                : "Formulário"}
          </button>
        ))}
      </div>
      <div className="pane-content">
        {tab === "fatos" && (
          <>
            {lead.sugestao && (
              <div className="suggestion">
                <small>
                  <Sparkles
                    size={13}
                    style={{ display: "inline", marginRight: 5 }}
                  />
                  IA sugere
                </small>
                <span className="confidence">
                  {pct(lead.sugestao.confianca * 100)}
                </span>
                <h3>{nomeEtapa(lead.sugestao.etapa)}</h3>
                <p>{lead.sugestao.motivo}</p>
                <Quote text={lead.sugestao.trecho} />
                {lead.sugestao.etapa === "desqualificado" &&
                  !lead.requalificado && (
                    <p style={{ marginTop: 10 }}>
                      Antes de aceitar, registre a tentativa de requalificação.
                    </p>
                  )}
                <div className="actions">
                  <button className="btn primary" onClick={aceitar}>
                    <Check size={14} />
                    Aceitar
                  </button>
                  <button className="btn" onClick={trocar}>
                    Trocar
                  </button>
                </div>
              </div>
            )}
            {lead.revisao && (
              <div className="review-tag">
                Em revisão · confiança {pct(lead.revisao.confianca * 100)}. Não
                há movimento automático.
              </div>
            )}
            {lead.bant_fora && !lead.requalificado && (
              <div className="notice">
                BANT fora do critério. Conversar antes de descartar.
              </div>
            )}
            <h3 style={{ margin: "18px 0 10px" }}>BANT na conversa</h3>
            {Object.entries(f.bant).map(([k, v]) => (
              <div className="fact" key={k}>
                <div className="fact-title">
                  <b>{BANT[k]}</b>
                  <Pill
                    tone={
                      v.status === "colhido"
                        ? "green"
                        : v.status === "parcial"
                          ? "amber"
                          : ""
                    }
                  >
                    {v.status === "nao_colhido"
                      ? "Não colhido"
                      : v.status === "colhido"
                        ? "Colhido"
                        : "Parcial"}
                  </Pill>
                </div>
                <p>{v.resumo || "Não colhido"}</p>
                {v.validado_na_conversa && (
                  <small style={{ color: "var(--primary)" }}>
                    Validado na conversa
                  </small>
                )}
                <Quote text={v.trecho} />
                {edited("fatos.bant." + k)}
              </div>
            ))}
            {(["dor", "desejo"] as const).map((k) => (
              <div className="fact" key={k}>
                <b>{k === "dor" ? "Dor" : "Desejo"} nas palavras do lead</b>
                <p>{f[k].texto || "Não colhido"}</p>
                <Quote text={f[k].trecho} />
                {edited("fatos." + k)}
              </div>
            ))}
            <div className="fact">
              <b>Decisores na call</b>
              {f.decisores.length ? (
                f.decisores.map((d, i) => (
                  <div key={i}>
                    <p>
                      {d.papel} ·{" "}
                      {d.vai_estar_na_call === "sim"
                        ? "Presença confirmada"
                        : d.vai_estar_na_call === "nao"
                          ? "Não estará"
                          : "Presença não colhida"}
                    </p>
                    <Quote text={d.trecho} />
                  </div>
                ))
              ) : (
                <p>Não colhido</p>
              )}
              {edited("fatos.decisores")}
            </div>
            <div className="fact">
              <b>Objeções</b>
              {f.objecoes.length ? (
                f.objecoes.map((o, i) => (
                  <div key={i}>
                    <p>
                      {o.texto}{" "}
                      <Pill tone={o.tratada ? "green" : "amber"}>
                        {o.tratada ? "Acolhida" : "Em aberto"}
                      </Pill>
                    </p>
                    <Quote text={o.trecho} />
                  </div>
                ))
              ) : (
                <p>Não colhido</p>
              )}
              {edited("fatos.objecoes")}
            </div>
            <div className="fact meta-grid">
              <div>
                <small>Especialidade</small>
                <p>{lead.especialidade}</p>
                {edited("especialidade")}
              </div>
              <div>
                <small>Cidade</small>
                <p>{lead.cidade}</p>
                {edited("cidade")}
              </div>
            </div>
            <div className="fact">
              <b>Quem indicou</b>
              <p>{f.quem_indicou.nome || "Não colhido"}</p>
              <Quote text={f.quem_indicou.trecho} />
              {edited("fatos.quem_indicou")}
            </div>
            <div className="fact">
              <b>Próximo passo</b>
              <p>{f.proximo_passo.acao || "Não colhido"}</p>
              <small>{data(f.proximo_passo.data)}</small>
              <Quote text={f.proximo_passo.trecho} />
              {edited("fatos.proximo_passo")}
            </div>
            {lead.data_retorno && (
              <div className="notice">
                Retomar em {data(lead.data_retorno, true)}
              </div>
            )}
          </>
        )}
        {tab === "qualidade" && (
          <>
            {!lead.analise && (
              <div className="empty">
                A análise aparece depois da conversa. Nenhum dado é presumido.
              </div>
            )}
            {[
              {
                title: "Pontos fortes",
                items: qualidade.filter((q) => q.resultado === "fez"),
                tone: "green",
              },
              {
                title: "Oportunidades",
                items: qualidade.filter((q) =>
                  ["parcial", "nao_fez"].includes(q.resultado),
                ),
                tone: "amber",
              },
              {
                title: "Ainda não se aplica",
                items: qualidade.filter((q) => q.resultado === "nao_se_aplica"),
                tone: "",
              },
            ].map((g) => (
              <div className="quality-group" key={g.title}>
                <h3>{g.title}</h3>
                {g.items.length ? (
                  g.items.map((q) => (
                    <div className="quality-item" key={q.item}>
                      <Pill tone={g.tone}>{RESULTADOS[q.resultado]}</Pill>
                      <strong>{QUALIDADE[q.item]}</strong>
                      <p>{q.observacao}</p>
                      <Quote text={q.trecho} />
                    </div>
                  ))
                ) : (
                  <p className="muted small">Sem itens neste grupo.</p>
                )}
              </div>
            ))}
          </>
        )}
        {tab === "formulário" && (
          <>
            <div className="notice">
              <ShieldCheck />
              Faturamento não é orçamento. O formulário não pergunta quem
              decide.
            </div>
            {lead.formulario ? (
              Object.entries(lead.formulario).map(([k, v]) => (
                <div className="fact" key={k}>
                  <small className="muted">{ROTULOS_FORMULARIO[k] || k}</small>
                  <p>
                    {typeof v === "boolean"
                      ? v
                        ? "Sim"
                        : "Não"
                      : k === "atendimento"
                        ? nomeAtendimento(v)
                        : v}
                  </p>
                </div>
              ))
            ) : (
              <div className="empty">Não há formulário neste lead.</div>
            )}
            <button className="btn" style={{ marginTop: 18 }} onClick={editar}>
              Editar dados do lead <ArrowRight size={14} />
            </button>
          </>
        )}
      </div>
    </>
  );
}
export function EditorFicha({
  lead,
  onClose,
  onSave,
}: {
  lead: Lead;
  onClose: () => void;
  onSave: (edicoes: Record<string, any>) => void;
}) {
  const original = fatosEfetivos(lead) || vazio();
  const [f, setF] = useState<Fatos>(structuredClone(original));
  const [meta, setMeta] = useState({
    nome: lead.nome,
    especialidade: lead.especialidade,
    cidade: lead.cidade,
    origem: lead.origem,
    telefone: lead.telefone,
    email: lead.email,
  });
  const [sdr, setSdr] = useState(lead.sdr_id);
  const [form, setForm] = useState(
    lead.formulario ? structuredClone(lead.formulario) : null,
  );
  const change = (k: keyof Fatos, v: any) => setF({ ...f, [k]: v });
  // Reunião de 13/11: ficha completa em abas, sem rolagem longa.
  const abas = [
    { id: "dados", nome: "Dados" },
    { id: "bant", nome: "BANT" },
    { id: "dor", nome: "Dor e desejo" },
    { id: "decisores", nome: "Decisores" },
    { id: "objecoes", nome: "Objeções" },
    { id: "proximo", nome: "Indicação e próximo passo" },
    ...(form ? [{ id: "formulario", nome: "Formulário" }] : []),
  ];
  const [aba, setAba] = useState("dados");
  const textpair = (k: "dor" | "desejo") => (
    <div className="form-grid">
      <label>
        Nas palavras do lead
        <input
          value={f[k].texto}
          onChange={(e) => change(k, { ...f[k], texto: e.target.value })}
        />
      </label>
      <label>
        Trecho de apoio
        <input
          value={f[k].trecho}
          onChange={(e) => change(k, { ...f[k], trecho: e.target.value })}
        />
      </label>
    </div>
  );
  return (
    <Modal
      wide
      title="Editar ficha"
      description="A edição da SDR prevalece sobre a análise. Só os campos alterados serão marcados como editados."
      onClose={onClose}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const changes: Record<string, any> = {};
          for (const [k, v] of Object.entries(meta))
            if (v !== (lead as any)[k]) changes[k] = v;
          for (const k of Object.keys(f) as (keyof Fatos)[]) {
            if (k === "bant") {
              for (const b of Object.keys(f.bant) as (keyof Fatos["bant"])[])
                if (
                  JSON.stringify(f.bant[b]) !== JSON.stringify(original.bant[b])
                )
                  changes["fatos.bant." + b] = f.bant[b];
            } else if (JSON.stringify(f[k]) !== JSON.stringify(original[k]))
              changes["fatos." + k] = f[k];
          }
          if (sdr !== lead.sdr_id) changes.sdr_id = sdr;
          if (form && JSON.stringify(form) !== JSON.stringify(lead.formulario))
            changes.formulario = form;
          onSave(changes);
        }}
      >
        <div
          className="tabbar rn-ficha-abas"
          role="tablist"
          aria-label="Partes da ficha"
        >
          {abas.map((a) => (
            <button
              key={a.id}
              type="button"
              role="tab"
              aria-selected={aba === a.id}
              className={aba === a.id ? "active" : ""}
              onClick={() => setAba(a.id)}
              data-testid={`ficha-aba-${a.id}`}
            >
              {a.nome}
            </button>
          ))}
        </div>
        {aba === "dados" && (
          <div className="form-grid">
            {Object.entries(meta).map(([k, v]) => (
              <label key={k}>
                {
                  {
                    nome: "Nome",
                    especialidade: "Especialidade",
                    cidade: "Cidade",
                    origem: "Origem",
                    telefone: "Telefone fictício",
                    email: "E-mail fictício",
                  }[k]
                }
                {k === "origem" ? (
                  <select
                    value={v}
                    onChange={(e) =>
                      setMeta({ ...meta, origem: e.target.value })
                    }
                  >
                    {ORIGENS.map((o) => (
                      <option key={o}>{o}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    required
                    value={v}
                    onChange={(e) => setMeta({ ...meta, [k]: e.target.value })}
                  />
                )}
              </label>
            ))}
            <label>
              SDR responsável
              <select value={sdr} onChange={(e) => setSdr(e.target.value)}>
                {EQUIPE.filter((pessoa) => pessoa.papel === "sdr").map(
                  (pessoa) => (
                    <option key={pessoa.id} value={pessoa.id}>
                      {pessoa.nome}
                    </option>
                  ),
                )}
              </select>
            </label>
          </div>
        )}
        {aba === "bant" &&
          Object.entries(f.bant).map(([k, b]) => (
            <section className="edit-section" key={k}>
              <h3>{BANT[k]}</h3>
              <div className="form-grid">
                <label>
                  Preenchimento
                  <select
                    value={b.status}
                    onChange={(e) =>
                      change("bant", {
                        ...f.bant,
                        [k]: { ...b, status: e.target.value },
                      })
                    }
                  >
                    <option value="nao_colhido">Não colhido</option>
                    <option value="parcial">Parcial</option>
                    <option value="colhido">Colhido</option>
                  </select>
                </label>
                <label className="check-label">
                  <input
                    type="checkbox"
                    checked={b.validado_na_conversa}
                    onChange={(e) =>
                      change("bant", {
                        ...f.bant,
                        [k]: { ...b, validado_na_conversa: e.target.checked },
                      })
                    }
                  />
                  Validado na conversa
                </label>
                <label>
                  Resumo
                  <input
                    value={b.resumo}
                    onChange={(e) =>
                      change("bant", {
                        ...f.bant,
                        [k]: { ...b, resumo: e.target.value },
                      })
                    }
                  />
                </label>
                <label>
                  Trecho
                  <input
                    value={b.trecho}
                    onChange={(e) =>
                      change("bant", {
                        ...f.bant,
                        [k]: { ...b, trecho: e.target.value },
                      })
                    }
                  />
                </label>
              </div>
            </section>
          ))}
        {aba === "dor" &&
          (["dor", "desejo"] as const).map((k) => (
            <section className="edit-section" key={k}>
              <h3>{k === "dor" ? "Dor" : "Desejo"}</h3>
              {textpair(k)}
            </section>
          ))}
        {aba === "decisores" && (
          <section className="edit-section">
            <h3>Decisores</h3>
            {f.decisores.map((d, i) => (
              <div className="form-grid array-row" key={i}>
                <label>
                  Papel
                  <select
                    value={d.papel}
                    onChange={(e) =>
                      change(
                        "decisores",
                        f.decisores.map((x, j) =>
                          j === i ? { ...x, papel: e.target.value } : x,
                        ),
                      )
                    }
                  >
                    {["proprio", "conjuge", "pai", "mae", "socio", "outro"].map(
                      (p) => (
                        <option key={p}>{p}</option>
                      ),
                    )}
                  </select>
                </label>
                <label>
                  Presença na call
                  <select
                    value={d.vai_estar_na_call}
                    onChange={(e) =>
                      change(
                        "decisores",
                        f.decisores.map((x, j) =>
                          j === i
                            ? { ...x, vai_estar_na_call: e.target.value }
                            : x,
                        ),
                      )
                    }
                  >
                    <option value="nao_colhido">Não colhido</option>
                    <option value="sim">Sim</option>
                    <option value="nao">Não</option>
                  </select>
                </label>
                <label>
                  Trecho
                  <input
                    value={d.trecho}
                    onChange={(e) =>
                      change(
                        "decisores",
                        f.decisores.map((x, j) =>
                          j === i ? { ...x, trecho: e.target.value } : x,
                        ),
                      )
                    }
                  />
                </label>
                <button
                  type="button"
                  className="btn"
                  onClick={() =>
                    change(
                      "decisores",
                      f.decisores.filter((_, j) => j !== i),
                    )
                  }
                >
                  Remover decisor
                </button>
              </div>
            ))}
            <button
              type="button"
              className="btn"
              onClick={() =>
                change("decisores", [
                  ...f.decisores,
                  {
                    papel: "proprio",
                    vai_estar_na_call: "nao_colhido",
                    trecho: "",
                  },
                ])
              }
            >
              Adicionar decisor
            </button>
          </section>
        )}
        {aba === "objecoes" && (
          <section className="edit-section">
            <h3>Objeções</h3>
            {f.objecoes.map((o, i) => (
              <div className="form-grid array-row" key={i}>
                {["tipo", "texto", "trecho"].map((k) => (
                  <label key={k}>
                    {k}
                    <input
                      value={(o as any)[k]}
                      onChange={(e) =>
                        change(
                          "objecoes",
                          f.objecoes.map((x, j) =>
                            j === i ? { ...x, [k]: e.target.value } : x,
                          ),
                        )
                      }
                    />
                  </label>
                ))}
                <label className="check-label">
                  <input
                    type="checkbox"
                    checked={o.tratada}
                    onChange={(e) =>
                      change(
                        "objecoes",
                        f.objecoes.map((x, j) =>
                          j === i ? { ...x, tratada: e.target.checked } : x,
                        ),
                      )
                    }
                  />
                  Acolhida
                </label>
                <button
                  type="button"
                  className="btn"
                  onClick={() =>
                    change(
                      "objecoes",
                      f.objecoes.filter((_, j) => j !== i),
                    )
                  }
                >
                  Remover objeção
                </button>
              </div>
            ))}
            <button
              type="button"
              className="btn"
              onClick={() =>
                change("objecoes", [
                  ...f.objecoes,
                  { tipo: "outro", texto: "", trecho: "", tratada: false },
                ])
              }
            >
              Adicionar objeção
            </button>
          </section>
        )}
        {aba === "proximo" && (
          <section className="edit-section">
            <h3>Indicação e próximo passo</h3>
            <div className="form-grid">
              {(["nome", "trecho"] as const).map((k) => (
                <label key={k}>
                  {k === "nome" ? "Quem indicou" : "Trecho da indicação"}
                  <input
                    value={f.quem_indicou[k]}
                    onChange={(e) =>
                      change("quem_indicou", {
                        ...f.quem_indicou,
                        [k]: e.target.value,
                      })
                    }
                  />
                </label>
              ))}
              {(["acao", "data", "trecho"] as const).map((k) => (
                <label key={k}>
                  {
                    {
                      acao: "Próxima ação",
                      data: "Data e hora (com fuso)",
                      trecho: "Trecho do combinado",
                    }[k]
                  }
                  <input
                    placeholder={
                      k === "data" ? "2026-11-13T09:00:00-03:00" : ""
                    }
                    value={f.proximo_passo[k]}
                    onChange={(e) =>
                      change("proximo_passo", {
                        ...f.proximo_passo,
                        [k]: e.target.value,
                      })
                    }
                  />
                </label>
              ))}
            </div>
          </section>
        )}
        {aba === "formulario" && form && (
          <section className="edit-section">
            <h3>Corrigir respostas do formulário</h3>
            <div className="form-grid">
              <label>
                {ROTULOS_FORMULARIO.atendimento}
                <select
                  value={form.atendimento || ""}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      atendimento: e.target.value || undefined,
                    })
                  }
                  data-testid="form-atendimento"
                >
                  <option value="">Não respondeu</option>
                  {SITUACOES_ATENDIMENTO.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.nome}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {ROTULOS_FORMULARIO.dificuldade}
                <input
                  value={form.dificuldade || ""}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      dificuldade: e.target.value || undefined,
                    })
                  }
                />
              </label>
              {Object.entries(form)
                .filter(([k]) => !["atendimento", "dificuldade"].includes(k))
                .map(([k, v]) => (
                  <label key={k}>
                    {ROTULOS_FORMULARIO[k] || k}
                    {typeof v === "boolean" ? (
                      <select
                        value={String(v)}
                        onChange={(e) =>
                          setForm({ ...form, [k]: e.target.value === "true" })
                        }
                      >
                        <option value="true">Sim</option>
                        <option value="false">Não</option>
                      </select>
                    ) : (
                      <input
                        value={v}
                        onChange={(e) =>
                          setForm({ ...form, [k]: e.target.value })
                        }
                      />
                    )}
                  </label>
                ))}
            </div>
          </section>
        )}
        <div className="dialog-actions">
          <button type="button" className="btn" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn primary" type="submit">
            Salvar alterações
          </button>
        </div>
      </form>
    </Modal>
  );
}
