/** Chat local do MDR OS. Estado e ações pertencem ao App. Autor: Pedro. */
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ArrowRight, BrainCircuit, ChevronDown, LockKeyhole, SendHorizontal, ThumbsDown, ThumbsUp } from "lucide-react";
import { EQUIPE } from "../config";
import { CATALOGO } from "../regras/mdros/entender";
import type { AcaoOS, Intencao, TrocaOS, UsuarioOS } from "../regras/mdros/tipos";
import { Pill } from "./ui";

export type MdrOSProps = {
  quem: UsuarioOS;
  setQuem: (id: string) => void;
  historico: TrocaOS[];
  perguntar: (texto: string) => void;
  avaliar: (id: string, valor: "sim" | "nao") => void;
  executar: (acao: AcaoOS) => void;
  painel?: ReactNode;
  dicas?: { id: string; texto: string }[];
};
const ordem = [...EQUIPE].sort((a, b) => Number(b.papel === "gestor") - Number(a.papel === "gestor"));
const sugeridas = (quem: UsuarioOS): string[] => {
  const ids: Intencao[] = quem.papel === "gestor"
    ? ["novos_sem_resposta", "funil", "origem", "aprendizados"]
    : ["minha_fila", "followups", "metas", "como_responder"];
  return ids.flatMap((id) => {
    const c = CATALOGO.find((item) => item.id === id && item.quem.includes(quem.papel));
    return c ? [c.exemplos[0]] : [];
  });
};

export function MdrOS({ quem, setQuem, historico, perguntar, avaliar, executar, painel, dicas = [] }: MdrOSProps) {
  const [texto, setTexto] = useState("");
  const campo = useRef<HTMLTextAreaElement>(null);
  const conversa = useRef<HTMLDivElement>(null);
  // O histórico visual acompanha o perfil. A memória do gestor fica no painel de aprendizados.
  const trocas = historico.filter((t) => t.usuario_id === quem.id);
  const ultimas = trocas.at(-1)?.resposta.perguntas || [];
  useEffect(() => { setTexto(""); }, [quem.id]);
  useEffect(() => {
    const el = conversa.current;
    const ultima = el?.querySelector<HTMLElement>(".mdros-exchange:last-of-type");
    if (el && ultima) el.scrollTop += ultima.getBoundingClientRect().top - el.getBoundingClientRect().top;
    else if (el) el.scrollTop = 0;
  }, [quem.id, trocas.length]);
  const enviar = (pergunta = texto) => {
    const limpa = pergunta.trim();
    if (!limpa) return;
    perguntar(limpa);
    setTexto("");
    campo.current?.focus();
  };
  const submit = (e: FormEvent) => { e.preventDefault(); enviar(); };
  return (
    <div className="mdros" data-testid="tela-mdr-os">
      <header className="mdros-heading page-heading">
        <div>
          <div className="mdros-title"><BrainCircuit aria-hidden="true" /><h1>MDR OS</h1><Pill tone="green">Leitura do CRM</Pill></div>
          <p>A inteligência do CRM. Pergunte em português; a resposta vem dos dados de agora.</p>
        </div>
        <label className="mdros-persona">
          <span>Ver como</span>
          <select className="input" aria-label="Ver como" data-testid="mdros-perfil" value={quem.id} onChange={(e) => setQuem(e.target.value)}>
            {ordem.map((u) => <option key={u.id} value={u.id}>{u.nome.split(" ")[0]} ({u.papel === "gestor" ? "gestor" : "SDR"})</option>)}
          </select>
        </label>
      </header>
      <div className="mdros-layout">
        <section className="mdros-chat panel" aria-label="Conversa com o MDR OS">
          <div className="mdros-chat-head">
            <div><span className="dot" /><strong>{quem.papel === "gestor" ? "Visão do gestor" : `Operação da ${quem.nome.split(" ")[0]}`}</strong></div>
            <span>Dados da sessão</span>
          </div>
          {quem.papel === "sdr" && <p className="mdros-notice" role="note">Suas perguntas ficam salvas para melhorar scripts e treinos. O gestor vê os temas mais perguntados.</p>}
          <div className="mdros-stream" ref={conversa} aria-live="polite" aria-relevant="additions" aria-label="Perguntas e respostas" data-testid="mdros-conversa">
            {!!dicas.length && (
              <section className="mdros-agreement" aria-label="Combinado com o gestor" data-testid="mdros-combinados">
                <h2>Combinado com o gestor</h2>
                {dicas.map((d) => <p key={d.id}>{d.texto}</p>)}
              </section>
            )}
            {!trocas.length ? (
              <div className="mdros-empty">
                <span className="mdros-empty-mark"><BrainCircuit size={28} aria-hidden="true" /></span>
                <h2>O que você quer entender?</h2>
                <p>{quem.papel === "gestor" ? "Do funil à próxima conversa. Comece por uma pergunta sobre a operação." : "Sua fila, seus leads e respostas para a conversa. Comece por aqui."}</p>
                <div className="mdros-suggestions">
                  {sugeridas(quem).map((p) => <button className="mdros-suggestion" type="button" key={p} onClick={() => enviar(p)}><span>{p}</span><ArrowRight size={16} aria-hidden="true" /></button>)}
                </div>
              </div>
            ) : trocas.map((t) => (
              <article className="mdros-exchange" key={t.id} data-testid={`mdros-troca-${t.id}`}>
                <div className="mdros-user-bubble"><span>{quem.nome.split(" ")[0]}</span><p>{t.pergunta}</p></div>
                <div className="mdros-answer" data-testid="mdros-resposta" data-resposta-id={t.id} data-intencao={t.resposta.intencao || "lacuna"} data-total={t.resposta.total}>
                  <div className="mdros-answer-author"><BrainCircuit size={15} aria-hidden="true" /><strong>MDR OS</strong></div>
                  {t.resposta.dica && <div className="mdros-answer-tip" data-testid="mdros-dica-aprovada"><span>Combinado com o gestor</span><p>{t.resposta.dica}</p></div>}
                  <p className="mdros-answer-summary">{t.resposta.resumo}</p>
                  {!!t.resposta.itens.length && <ul className="mdros-results">{t.resposta.itens.slice(0, 5).map((item, i) => <li key={`${item.lead_id || item.nome}-${i}`} data-lead-id={item.lead_id}><strong>{item.nome}</strong><span> · {item.detalhe}</span></li>)}</ul>}
                  {t.resposta.mais > 0 && <p className="mdros-more">Mais {t.resposta.mais} {t.resposta.mais === 1 ? "item" : "itens"} na tela de origem.</p>}
                  <details className="mdros-evidence">
                    <summary><ChevronDown size={14} aria-hidden="true" />Como cheguei nisso</summary>
                    <dl><div><dt>Regra</dt><dd>{t.resposta.regra}</dd></div><div><dt>Filtro</dt><dd>{t.resposta.filtro}</dd></div><div><dt>Período</dt><dd>{t.resposta.periodo}</dd></div></dl>
                  </details>
                  <p className="mdros-source">{t.resposta.fonte}</p>
                  {!!t.resposta.acoes.length && <div className="mdros-answer-actions">{t.resposta.acoes.slice(0, 2).map((a, i) => <button className={`btn ${i === 0 ? "primary" : ""}`} type="button" key={`${a.rotulo}-${i}`} onClick={() => a.pergunta ? enviar(a.pergunta) : executar(a)}>{a.rotulo}<ArrowRight size={14} aria-hidden="true" /></button>)}</div>}
                  <div className="mdros-feedback" aria-label="Essa resposta ajudou?">
                    <button type="button" aria-pressed={t.ajudou === "sim"} onClick={() => avaliar(t.id, "sim")}><ThumbsUp size={14} aria-hidden="true" />Ajudou</button>
                    <button type="button" aria-pressed={t.ajudou === "nao"} onClick={() => avaliar(t.id, "nao")}><ThumbsDown size={14} aria-hidden="true" />Não ajudou</button>
                  </div>
                </div>
              </article>
            ))}
            {!!trocas.length && !!ultimas.length && <div className="mdros-related" aria-label="Perguntas relacionadas">{ultimas.slice(0, 3).map((p) => <button type="button" key={p} onClick={() => enviar(p)}>{p}<ArrowRight size={13} aria-hidden="true" /></button>)}</div>}
          </div>
          <form className="mdros-composer" onSubmit={submit}>
            <label htmlFor="mdros-pergunta">Pergunte ao MDR OS</label>
            <div className="mdros-input-row">
              <textarea id="mdros-pergunta" data-testid="mdros-pergunta" ref={campo} rows={2} value={texto} placeholder="Ex.: quem eu chamo agora?" onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); enviar(); }
              }} />
              <button className="btn primary" type="submit" disabled={!texto.trim()} aria-label="Enviar pergunta"><SendHorizontal size={18} aria-hidden="true" /></button>
            </div>
            <small>Enter para perguntar · Shift+Enter para quebrar linha.</small>
          </form>
        </section>
        <aside className="mdros-side" aria-label={quem.papel === "gestor" ? "Aprendizados do gestor" : "Contexto da SDR"}>
          {painel || <section className="panel mdros-context">
            <div className="panel-head"><div><h2>{quem.papel === "gestor" ? "Uma pergunta, um caminho" : "Só a sua operação"}</h2></div><LockKeyhole size={18} aria-hidden="true" /></div>
            <p>{quem.papel === "gestor" ? "A resposta usa o estado atual do CRM. Cada número mostra a regra e o filtro usados." : "Você vê os leads da sua carteira. Comparações entre SDRs ficam com o gestor."}</p>
            <ol><li><strong>Pergunte</strong><span>Use suas palavras para consultar os dados.</span></li><li><strong>Confira a fonte</strong><span>Abra “Como cheguei nisso” para entender a conta.</span></li><li><strong>Vá para a ação</strong><span>O botão abre a tela certa. Você continua no controle.</span></li></ol>
            <p className="mdros-context-note">O MDR OS não envia mensagens, não move leads e não altera scripts sozinho.</p>
          </section>}
        </aside>
      </div>
    </div>
  );
}
