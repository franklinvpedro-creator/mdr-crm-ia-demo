/**
 * Aba Playbook: o processo de vendas na versão da liderança. Regras, BANT,
 * quem decide, etapas com entrada e saída, scripts e objeções aprovados, e o
 * modo treino. A SDR só lê; o gestor edita.
 * Autor: Pedro.
 */
import { useState } from "react";
import { Check, CircleDashed, GraduationCap, Pencil, Plus, Send, X } from "lucide-react";
import { nomeEtapa } from "../config";
import { aprovados, OBJECOES, type Papel, type Script } from "../regras/scripts";
import { TREINOS, resumoTreino, type Playbook as TPlaybook, type Treino as TTreino } from "../regras/playbook";
import { Modal, Pill } from "./ui";
import { Checklist, Corpo } from "./Scripts";

const BANT_NOME = { orcamento: "Orçamento", decisor: "Decisor", necessidade: "Necessidade", prazo: "Prazo" } as const;

export function Playbook({
  playbook,
  alterar,
  scripts,
  perfil,
  criarScript,
  abrirScript,
}: {
  playbook: TPlaybook;
  alterar: (p: TPlaybook, aviso: string) => void;
  scripts: Script[];
  perfil: Papel;
  criarScript: (base: Partial<Script>) => void;
  abrirScript: (id: string) => void;
}) {
  const [editando, setEditando] = useState<string | null>(null);
  const [treino, setTreino] = useState<TTreino | null>(null);
  const gestor = perfil === "gestor";
  const ok = aprovados(scripts);
  const titulo = (id: string) => ok.find((s) => s.id === id);
  return (
    <div className="pb" data-testid="aba-playbook">
      <div className="pb-top">
        <div>
          <h2>{playbook.titulo}</h2>
          <p className="sc-mini">
            Versão {playbook.versao}. {playbook.situacao}. {gestor ? "Você pode editar." : "A SDR consulta; quem edita é o gestor."} O copiloto e as sugestões leem daqui.
          </p>
        </div>
        <button className="btn sc-ia-alt" onClick={() => setTreino(TREINOS[0])}>
          <GraduationCap size={16} /> Modo treino
        </button>
      </div>
      <div className="pb-g2">
        <section className="panel">
          <h3>Regras do MDR</h3>
          <ul className="pb-regras">
            {playbook.regras.map((r) => (
              <li key={r}>
                <Check size={14} /> {r}
              </li>
            ))}
          </ul>
        </section>
        <section className="panel">
          <h3>BANT e quem decide</h3>
          <dl className="pb-bant">
            {(Object.keys(BANT_NOME) as (keyof typeof BANT_NOME)[]).map((k) => (
              <div key={k}>
                <dt>{BANT_NOME[k]}</dt>
                <dd>{playbook.bant[k]}</dd>
              </div>
            ))}
            <div>
              <dt>Quem decide</dt>
              <dd>{playbook.quem_decide}</dd>
            </div>
          </dl>
        </section>
      </div>
      <h3 className="pb-h">Etapas</h3>
      <div className="pb-etapas">
        {playbook.etapas.map((e) => {
          const edit = editando === e.etapa;
          return (
            <section key={e.etapa} className="panel pb-etapa" data-testid={`playbook-${e.etapa}`}>
              <header>
                <h4>{nomeEtapa(e.etapa)}</h4>
                {gestor && (
                  <button className="icon-btn" aria-label={edit ? `Fechar edição de ${nomeEtapa(e.etapa)}` : `Editar ${nomeEtapa(e.etapa)}`} onClick={() => setEditando(edit ? null : e.etapa)}>
                    {edit ? <X size={15} /> : <Pencil size={15} />}
                  </button>
                )}
              </header>
              {edit ? (
                <EditorEtapa
                  e={e}
                  salvar={(n) => {
                    alterar({ ...playbook, etapas: playbook.etapas.map((x) => (x.etapa === e.etapa ? n : x)) }, `Playbook de ${nomeEtapa(e.etapa)} atualizado.`);
                    setEditando(null);
                  }}
                />
              ) : (
                <>
                  <p>
                    <b>Entra</b> {e.entrada}
                  </p>
                  <p>
                    <b>Sai</b> {e.saida}
                  </p>
                  <ul>
                    {e.sdr_faz.map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                  </ul>
                  <div className="pb-scr">
                    {e.scripts.map((id) => {
                      const s = titulo(id);
                      return s ? (
                        <button key={id} className="pb-chip" onClick={() => abrirScript(id)} title="Abrir script">
                          {s.titulo}
                        </button>
                      ) : (
                        <span key={id} className="pb-chip off">
                          Script sem aprovação
                        </span>
                      );
                    })}
                    {!e.scripts.length && (
                      <button className="text-button" onClick={() => criarScript({ etapas: [e.etapa] })}>
                        <Plus size={14} /> Criar script
                      </button>
                    )}
                  </div>
                </>
              )}
            </section>
          );
        })}
      </div>
      <h3 className="pb-h">Objeções e respostas aprovadas</h3>
      <div className="pb-obj">
        {OBJECOES.map((o) => {
          const rs = ok.filter((s) => s.categoria === "objecao" && s.objecao === o);
          return (
            <section key={o} className={`panel pb-o ${rs.length ? "" : "vazia"}`} data-testid={`objecao-${o}`}>
              <h4>{o.charAt(0).toUpperCase() + o.slice(1)}</h4>
              {rs.map((s) => (
                <button key={s.id} className="pb-resp" onClick={() => abrirScript(s.id)}>
                  <Corpo texto={s.corpo} limite={160} />
                </button>
              ))}
              {!rs.length && (
                <p className="sc-mini">
                  Nenhuma resposta aprovada.{" "}
                  <button className="text-button" onClick={() => criarScript({ categoria: "objecao", objecao: o, titulo: `Objeção: ${o}`, etapas: ["respondido", "qualificacao"] })}>
                    Criar script
                  </button>
                </p>
              )}
            </section>
          );
        })}
      </div>
      <p className="live-note">
        Quando a leitura da conversa encontra uma destas objeções, o copiloto sugere a resposta aprovada. Na versão real, a IA usa este playbook como contexto.
      </p>
      {treino && <Treino t={treino} trocar={setTreino} fechar={() => setTreino(null)} />}
    </div>
  );
}

function EditorEtapa({ e, salvar }: { e: TPlaybook["etapas"][number]; salvar: (n: TPlaybook["etapas"][number]) => void }) {
  const [entrada, setEntrada] = useState(e.entrada);
  const [saida, setSaida] = useState(e.saida);
  const [faz, setFaz] = useState(e.sdr_faz.join("\n"));
  return (
    <div className="pb-ed">
      <label>
        Critério de entrada
        <textarea className="input" value={entrada} onChange={(x) => setEntrada(x.target.value)} />
      </label>
      <label>
        Critério de saída
        <textarea className="input" value={saida} onChange={(x) => setSaida(x.target.value)} />
      </label>
      <label>
        O que a SDR faz, uma linha por item
        <textarea className="input" value={faz} onChange={(x) => setFaz(x.target.value)} />
      </label>
      <button className="btn primary" onClick={() => salvar({ ...e, entrada, saida, sdr_faz: faz.split("\n").map((x) => x.trim()).filter(Boolean) })}>
        Salvar
      </button>
    </div>
  );
}

/** Treino com lead simulado. No MVP, o lead segue um roteiro pronto; na versão real, a IA faz o lead. */
function Treino({ t, trocar, fechar }: { t: TTreino; trocar: (t: TTreino) => void; fechar: () => void }) {
  const [respostas, setRespostas] = useState<string[]>([]);
  const [texto, setTexto] = useState("");
  const fim = respostas.length >= t.turnos.length;
  const resumo = fim ? resumoTreino(t, respostas) : null;
  const responder = () => {
    if (!texto.trim()) return;
    setRespostas([...respostas, texto.trim()]);
    setTexto("");
  };
  return (
    <Modal title="Modo treino" description={`${t.titulo}. Lead simulado: ${t.lead.nome}, ${t.lead.especialidade.toLowerCase()}. Nada é registrado no CRM.`} onClose={fechar} wide>
      <div className="sc-seg pb-tsel" role="radiogroup" aria-label="Roteiro de treino">
        {TREINOS.map((x) => (
          <button
            key={x.id}
            role="radio"
            aria-checked={x.id === t.id}
            className={x.id === t.id ? "on" : ""}
            onClick={() => {
              trocar(x);
              setRespostas([]);
              setTexto("");
            }}
          >
            {x.titulo}
          </button>
        ))}
      </div>
      <div className="pb-chat" aria-live="polite">
        {t.turnos.slice(0, respostas.length + 1).map((tu, i) => (
          <div key={i}>
            {i < t.turnos.length && (
              <p className="pb-msg in">
                <span>{tu.lead}</span>
              </p>
            )}
            {respostas[i] && (
              <p className="pb-msg out">
                <span>{respostas[i]}</span>
              </p>
            )}
          </div>
        ))}
      </div>
      {!fim ? (
        <div className="pb-resp-in">
          <textarea
            className="input"
            aria-label="Sua resposta"
            autoFocus
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                responder();
              }
            }}
            placeholder="Responda como responderia no WhatsApp. Enter manda para o lead simulado."
          />
          <button className="btn primary" onClick={responder} disabled={!texto.trim()}>
            <Send size={15} /> Responder
          </button>
          <p className="sc-mini">
            Turno {respostas.length + 1} de {t.turnos.length}. O que o roteiro espera aparece no fim.
          </p>
        </div>
      ) : (
        resumo && (
          <div className="pb-res" data-testid="checklist-treino">
            <h3>Checklist do treino</h3>
            <Checklist v={{ bloqueios: resumo.bloqueios, oportunidades: resumo.oportunidades, fortes: resumo.fortes }} />
            <ol className="pb-esp">
              {t.turnos.map((tu, i) => (
                <li key={i}>
                  {resumo.porTurno[i].oportunidades.length || resumo.porTurno[i].bloqueios.length ? <CircleDashed size={14} /> : <Check size={14} />}
                  <span>
                    <b>Turno {i + 1}.</b> O roteiro esperava: {tu.espera}
                  </span>
                </li>
              ))}
            </ol>
            <div className="dialog-actions">
              <button
                className="btn"
                onClick={() => {
                  setRespostas([]);
                  setTexto("");
                }}
              >
                Treinar de novo
              </button>
              <button className="btn primary" onClick={fechar}>
                Concluir
              </button>
            </div>
          </div>
        )
      )}
      <Pill tone="gold">No MVP, o lead segue um roteiro pronto. Na versão real, a IA faz o lead.</Pill>
    </Modal>
  );
}
