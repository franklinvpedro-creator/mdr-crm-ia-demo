/** Painel do gestor: evidências das perguntas e estratégias sob aprovação. Autor: Pedro. */
import { useState, type FormEvent } from "react";
import { ArrowUpRight, Check, ChevronDown, LockKeyhole, X } from "lucide-react";
import config from "../dados/mdros-config.json";
import type { AprendizadosOS, EstrategiaOS, TemaOS, TipoEstrategiaOS } from "../regras/mdros/memoria-tipos";
import type { AcaoOS } from "../regras/mdros/tipos";
import type { Script } from "../regras/scripts";
import { copiar } from "./area";
import { Pill } from "./ui";

export type MdrOSAprendizadosProps = {
  dados: AprendizadosOS;
  aprovar: (e: EstrategiaOS, resposta?: string) => void;
  descartar: (e: EstrategiaOS, motivo: string) => void;
  executar: (a: AcaoOS) => void;
  criarScript: (base: Partial<Script>) => void;
};
const tipos: Record<TipoEstrategiaOS, string> = { treino: "Treino", atalho: "Atalho", script_novo: "Script novo", melhoria_crm: "Melhoria do CRM", resposta_padrao: "Resposta padrão", coaching: "Coaching", revisar_resposta: "Revisar resposta" };
const dia = (valor: string) => {
  const data = new Date(valor);
  return Number.isFinite(data.getTime()) ? data.toLocaleDateString("pt-BR", { timeZone: "America/Fortaleza", day: "2-digit", month: "2-digit" }) : "data não disponível";
};
const quemPerguntou = (tema: TemaOS) => tema.porUsuario.map((p) => `${p.nome.split(" ")[0]} ${p.total}`).join(" · ");
function DetalheEstrategia({ e }: { e: EstrategiaOS }) {
  return <>
    <p className="mdros-strategy-evidence">{e.evidencia}</p>
    <dl className="mdros-strategy-detail"><div><dt>O que muda</dt><dd>{e.muda}</dd></div><div><dt>Onde aparece</dt><dd>{e.onde}</dd></div><div><dt>Acompanhar</dt><dd>{e.metrica}</dd></div></dl>
    <p className="mdros-review">Revisar em {dia(e.revisao_em)}: {e.metrica}</p>
  </>;
}
export function MdrOSAprendizados({ dados, aprovar, descartar, executar, criarScript }: MdrOSAprendizadosProps) {
  const [copia,setCopia]=useState<Record<string,string>>({});
  const copiarPedido=async (e:EstrategiaOS)=>{const ok=await copiar(e.dica);setCopia(c=>({...c,[e.id]:ok?"Pedido copiado.":"Selecione o pedido acima e copie manualmente."}));};
  const [respostas, setRespostas] = useState<Record<string, string>>({});
  const [rejeitando, setRejeitando] = useState<string | null>(null);
  const [motivo, setMotivo] = useState("");
  const confirmarDescarte = (evento: FormEvent, estrategia: EstrategiaOS) => {
    evento.preventDefault();
    if (!motivo.trim()) return;
    descartar(estrategia, motivo.trim());
    setRejeitando(null);
    setMotivo("");
  };
  return <section className="mdros-learning panel" data-testid="mdros-aprendizados" aria-label="Aprendizados">
    <div className="panel-head mdros-learning-head"><div><h2>Aprendizados</h2><p>As perguntas mostram o que o time precisa.</p></div><LockKeyhole size={17} aria-label="Visão do gestor" /></div>
    <details className="mdros-learning-section" open>
      <summary><span><ChevronDown size={14} aria-hidden="true" />Mais perguntado</span><Pill>{config.janelaDias} dias</Pill></summary>
      {dados.maisPerguntado.length ? <ul className="mdros-topics">{dados.maisPerguntado.map((t) => <li key={t.tema}>
        <div className="mdros-topic-title"><strong>{t.titulo}</strong><b>{t.total}</b></div>
        <p>{quemPerguntou(t)}</p>
        <small>{t.ajudouPct === null ? "Sem avaliação ainda" : `${Math.round(t.ajudouPct)}% das avaliações marcaram Ajudou`}</small>
      </li>)}</ul> : <p className="mdros-learning-empty">Nenhuma pergunta neste período.</p>}
    </details>
    <details className="mdros-learning-section">
      <summary><span><ChevronDown size={14} aria-hidden="true" />Sem resposta ainda</span><Pill>{dados.semResposta.length}</Pill></summary>
      {dados.semResposta.length ? <ul className="mdros-topics">{dados.semResposta.map((t) => <li key={t.tema}>
        <div className="mdros-topic-title"><strong>{t.titulo}</strong><b>{t.semResposta}</b></div>
        <p>{quemPerguntou(t)}</p><blockquote>{t.exemplo}</blockquote>
      </li>)}</ul> : <p className="mdros-learning-empty">Nenhuma pergunta sem resposta neste período.</p>}
    </details>
    <details className="mdros-learning-section" open>
      <summary><span><ChevronDown size={14} aria-hidden="true" />Estratégias sugeridas</span><Pill>{dados.sugeridas.length}</Pill></summary>
      <div className="mdros-strategies">{dados.sugeridas.length ? dados.sugeridas.map((e, indice) => <article className="mdros-strategy" key={e.id} data-testid="mdros-estrategia" data-estrategia-id={e.id} data-tipo={e.tipo}>
        <details open={indice === 0 ? true : undefined}>
          <summary className="mdros-strategy-summary"><span className="mdros-strategy-tags"><Pill tone="green">{tipos[e.tipo]}</Pill>{e.privado && <Pill>Só gestor</Pill>}</span><strong>{e.titulo}</strong><ChevronDown size={15} aria-hidden="true" /></summary>
          <div className="mdros-strategy-body">
            <DetalheEstrategia e={e} />
            {e.tipo === "melhoria_crm" && <><p className="mdros-approved-tip">{e.dica}</p><button className="btn" type="button" onClick={()=>copiarPedido(e)}>Copiar pedido</button><small aria-live="polite">{copia[e.id]}</small></>}
            {e.tipo === "resposta_padrao" && <label className="mdros-strategy-input" htmlFor={`resposta-${e.id}`}>Resposta do gestor <span>Obrigatória antes de aprovar</span><textarea id={`resposta-${e.id}`} data-testid="mdros-resposta-padrao" rows={4} value={respostas[e.id] || ""} onChange={(ev) => setRespostas((atual) => ({ ...atual, [e.id]: ev.target.value }))} placeholder="Escreva a resposta que o time poderá usar." required /></label>}
            {rejeitando === e.id ? <form className="mdros-discard" onSubmit={(ev) => confirmarDescarte(ev, e)}>
              <label htmlFor={`motivo-${e.id}`}>Por que descartar?<textarea autoFocus id={`motivo-${e.id}`} rows={2} value={motivo} onChange={(ev) => setMotivo(ev.target.value)} required /></label>
              <div className="mdros-strategy-actions"><button className="btn" type="submit" disabled={!motivo.trim()}>Confirmar descarte</button><button className="btn subtle" type="button" onClick={() => { setRejeitando(null); setMotivo(""); }}>Cancelar</button></div>
            </form> : <div className="mdros-strategy-actions"><button className="btn primary" type="button" disabled={e.tipo === "resposta_padrao" && !respostas[e.id]?.trim()} onClick={() => aprovar(e, e.tipo === "resposta_padrao" ? respostas[e.id].trim() : undefined)}><Check size={14} aria-hidden="true" />Aprovar</button><button className="btn" type="button" onClick={() => { setRejeitando(e.id); setMotivo(""); }}><X size={14} aria-hidden="true" />Descartar</button></div>}
          </div>
        </details>
      </article>) : <p className="mdros-learning-empty">Nenhuma estratégia aguardando aprovação.</p>}</div>
    </details>
    <details className="mdros-learning-section" open={dados.aprovadas.length ? true : undefined}>
      <summary><span><ChevronDown size={14} aria-hidden="true" />Aprovadas</span><Pill tone="green">{dados.aprovadas.length}</Pill></summary>
      <div className="mdros-strategies">{dados.aprovadas.length ? dados.aprovadas.map((d) => <article className="mdros-strategy mdros-approved" key={d.estrategia.id} data-testid="mdros-estrategia-aprovada" data-estrategia-id={d.estrategia.id}>
        <span className="mdros-strategy-tags"><Pill tone="green">{tipos[d.estrategia.tipo]}</Pill>{d.estrategia.privado && <Pill>Só gestor</Pill>}</span>
        <h3>{d.estrategia.titulo}</h3><p className="mdros-approved-date">Aprovada em {dia(d.em)}</p>
        <p className="mdros-approved-tip">{d.resposta || d.estrategia.dica}</p>
        <p className="mdros-review">Revisar em {dia(d.estrategia.revisao_em)}: {d.estrategia.metrica}</p>
        {(d.estrategia.acao || d.estrategia.script) && <div className="mdros-strategy-actions">{d.estrategia.script ? <button type="button" className="btn" onClick={() => criarScript(d.estrategia.script!)}>Criar script<ArrowUpRight size={14} aria-hidden="true" /></button> : d.estrategia.acao && <button type="button" className="btn" onClick={() => executar(d.estrategia.acao!)}>{d.estrategia.acao.rotulo}<ArrowUpRight size={14} aria-hidden="true" /></button>}</div>}
      </article>) : <p className="mdros-learning-empty">Nenhuma estratégia aprovada.</p>}</div>
    </details>
    <p className="mdros-learning-foot">Aprovar libera a dica. Scripts e cadências continuam passando pelo editor e pela aprovação.</p>
  </section>;
}
