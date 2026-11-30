/**
 * Tela Ligações (reunião de 13/11, item 18): o discador da SDR. Liga em
 * sequência para a fila do dia e a base antiga; quem não atende ou cai na
 * caixa postal é registrado sozinho; quem atende abre a ficha com o que a SDR
 * precisa para continuar a venda, e ela marca a call na agenda do CRM.
 * Simulação: nada é discado. Os desfechos vêm de src/dados/discador-demo.json.
 * Autor: Pedro.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Ban,
  CalendarPlus,
  Check,
  MessageSquare,
  Pause,
  PhoneCall,
  PhoneOff,
  Play,
  RotateCcw,
  Square,
  Undo2,
  Voicemail,
} from "lucide-react";
import type { Lead } from "../modelo";
import { EQUIPE, REGUA, nomeEtapa } from "../config";
import type { Script } from "../regras/scripts";
import type { Cadencia } from "../regras/cadencias";
import * as D from "../regras/discador";
import { RESULTADOS_LIGACAO, nomeResultadoLigacao, type ResultadoLigacao } from "../regras/ligacoes";
import { NOME_TIPO_PROVA } from "../regras/provas";
import { textoHorario } from "../regras/agenda-crm";
import { duracao } from "../regras/inbox";
import { Pill, data } from "./ui";

export type AcoesDiscador = {
  /** Começa a sessão; a App guarda os leads de antes para desfazer. */
  iniciar: (s: D.SessaoDiscador) => void;
  /** Registro automático (não atendeu, caixa postal), sem aviso. */
  registrar: (leadId: string, payload: Record<string, any>, texto: string) => boolean;
  /** Resultado de quem atendeu. Agendou abre a agenda no horário escolhido. */
  salvarAtendida: (leadId: string, payload: Record<string, any>, texto: string, horario?: string) => boolean;
  /** Abre a agenda do CRM para marcar a call. */
  agendar: (leadId: string, horario?: string) => void;
  /** O lead pediu, na ligação, para não receber mais contato. */
  parar: (leadId: string, payload: Record<string, any>, texto: string) => boolean;
  abrir: (leadId: string) => void;
  desfazerSessao: () => void;
};

const SDRS = EQUIPE.filter((e) => e.papel === "sdr");
const primeiro = (n: string) => n.split(" ")[0];
const ATENDIDAS = RESULTADOS_LIGACAO.filter((r) => r.atendida);
const NOME_DESFECHO: Record<D.Chamada["desfecho"], string> = {
  atendeu: "Atendeu",
  nao_atendeu: "Não atendeu",
  caixa_postal: "Caixa postal",
  pulado: "Pulado",
};

function statusDaLinha(s: D.SessaoDiscador | null, i: number, leadId: string) {
  const c = s?.chamadas.find((x) => x.lead_id === leadId);
  if (c) {
    if (c.desfecho === "atendeu") return { texto: c.resultado ? nomeResultadoLigacao(c.resultado) : "Em ligação", tom: !c.resultado ? "gold" : c.resultado === "agendou" ? "green" : "" };
    if (c.desfecho === "pulado") return { texto: c.motivo ? `Pulado: ${D.NOME_FORA[c.motivo].toLowerCase()}` : "Pulado", tom: "amber" };
    return { texto: NOME_DESFECHO[c.desfecho], tom: "" };
  }
  if (s && i === s.pos && s.estado === "discando") return { texto: "Chamando", tom: "gold" };
  return { texto: "Na fila", tom: "" };
}

export function Ligacoes({
  leads,
  scripts,
  cadencias,
  sessao,
  setSessao,
  sdr,
  setSdr,
  acoes,
  avisar,
}: {
  leads: Lead[];
  scripts: Script[];
  cadencias: Cadencia[];
  sessao: D.SessaoDiscador | null;
  setSessao: (s: D.SessaoDiscador | null) => void;
  sdr: string;
  setSdr: (id: string) => void;
  acoes: AcoesDiscador;
  avisar: (t: string, erro?: boolean) => void;
}) {
  const [filtro, setFiltro] = useState<D.FiltroDiscador>("todas");
  const ativa = !!sessao && sessao.estado !== "fim";
  const dono = ativa ? sessao!.sdr : sdr;
  const fila = useMemo(() => D.filaDoDiscador(leads, scripts, dono, REGUA.agora, REGUA, cadencias), [leads, scripts, dono, cadencias]);
  const leadsRef = useRef(leads);
  leadsRef.current = leads;
  const sessaoRef = useRef(sessao);
  sessaoRef.current = sessao;

  // O toque: quem não atende é registrado e o discador segue; quem atende para a fila.
  useEffect(() => {
    if (!sessao || sessao.estado !== "discando") return;
    const atual = D.chamadaAtual(sessao);
    if (!atual) return;
    const t = window.setTimeout(() => {
      const l = leadsRef.current.find((x) => x.id === atual.lead_id);
      const fora = l ? D.motivoFora(l, atual.lista) : "parar";
      if (fora) return setSessao(D.tocar(sessao, "pulado", fora));
      const d = D.desfechoSimulado(atual.lead_id);
      if (d !== "atendeu" && !acoes.registrar(atual.lead_id, D.payloadDaLigacao(atual, d), D.textoAutomatico(d)))
        return setSessao(D.tocar(sessao, "pulado"));
      setSessao(D.tocar(sessao, d));
    }, D.TOQUE_MS);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessao]);
  // Sair da tela com o discador ligando pausa a fila; a SDR continua quando voltar.
  useEffect(
    () => () => {
      const s = sessaoRef.current;
      if (s?.estado === "discando") setSessao(D.pausar(s));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const iniciar = () => {
    try {
      acoes.iniciar(D.novaSessao(fila, sdr, filtro));
    } catch (e) {
      avisar((e as Error).message, true);
    }
  };
  const resumo = sessao ? D.resumoSessao(sessao) : null;
  const atual = sessao ? D.chamadaAtual(sessao) : null;
  const leadAtual = atual ? leads.find((l) => l.id === atual.lead_id) : undefined;
  const ultima = sessao?.chamadas.at(-1);
  const leadUltima = ultima ? leads.find((l) => l.id === ultima.lead_id) : undefined;
  const linhas = ativa || sessao?.estado === "fim" ? sessao!.fila : D.filtrarFila(fila, filtro).map((i) => ({ lead_id: i.lead.id, lista: i.lista, motivo: i.motivo, dia: i.dia, script_id: i.script_id }));
  const contagemFora = Object.entries(
    fila.fora.reduce<Record<string, number>>((n, x) => ({ ...n, [x.motivo]: (n[x.motivo] || 0) + 1 }), {}),
  ) as [D.MotivoFora, number][];
  const hoje = D.ligacoesDeHoje(leads);
  // Durante a sessão, as listas contam a fila da sessão; fora dela, a fila de agora.
  const contar = (l?: D.ListaDiscador) => (ativa ? sessao!.fila : fila.itens).filter((i) => !l || i.lista === l).length;
  // Quem atende abre a ficha na tela; quando a ligação termina, a tela volta para o discador.
  const secaoRef = useRef<HTMLElement>(null);
  const estadoAntes = useRef(sessao?.estado);
  useEffect(() => {
    const antes = estadoAntes.current;
    estadoAntes.current = sessao?.estado;
    if (antes === sessao?.estado || !(sessao?.estado === "em_ligacao" || antes === "em_ligacao")) return;
    const reduzido = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    secaoRef.current?.scrollIntoView({ block: "start", behavior: reduzido ? "auto" : "smooth" });
  }, [sessao?.estado]);

  return (
    <div className="pp rn-lg" data-testid="tela-ligacoes">
      <div className="page-heading">
        <div>
          <h1>Ligações</h1>
          <p className="muted">Discador da SDR: liga em sequência, registra quem não atende e abre a ficha de quem atende para continuar a venda.</p>
        </div>
        <div className="heading-actions">
          <div className="sc-seg" role="radiogroup" aria-label="Discando como">
            <span className="sc-seg-l">Discando como</span>
            {SDRS.map((s) => (
              <button
                key={s.id}
                role="radio"
                aria-checked={dono === s.id}
                className={dono === s.id ? "on" : ""}
                disabled={ativa}
                title={ativa ? "Encerre a sessão para trocar de SDR" : undefined}
                onClick={() => setSdr(s.id)}
              >
                {primeiro(s.nome)}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="pp-metas" aria-label="Ligações de hoje por SDR">
        {SDRS.map((s) => {
          const h = D.hojeDaSdr(leads, s.id);
          return (
            <div key={s.id} className="pp-meta" data-testid={`ligacoes-hoje-${s.id}`}>
              <span className="avatar">{s.iniciais}</span>
              <div>
                <b>{primeiro(s.nome)}</b>
                <span>
                  {h.ligacoes} {h.ligacoes === 1 ? "ligação" : "ligações"} hoje, {h.atendidas} {h.atendidas === 1 ? "atendida" : "atendidas"}, {h.agendou}{" "}
                  {h.agendou === 1 ? "call marcada" : "calls marcadas"}
                </span>
              </div>
              <small className={h.discador ? "ok" : ""}>{h.discador ? `${h.discador} pelo discador` : "Sem discador hoje"}</small>
            </div>
          );
        })}
      </div>
      <p className="pp-sim">
        <AlertCircle size={15} /> Simulação: nada é discado. Na versão real, a ligação sai pelo WhatsApp oficial ou pela telefonia, só para quem deu permissão.
      </p>
      {fila.silencio && (
        <p className="pp-sim warn" role="note">
          Janela de silêncio: o discador não liga entre {REGUA.janelaSilencio?.inicio ?? 21}h e {REGUA.janelaSilencio?.fim ?? 8}h nem no domingo.
        </p>
      )}

      <section className="panel rn-lg-discador" data-testid="discador" data-estado={sessao?.estado || "pronto"} ref={secaoRef}>
        <div className="panel-head">
          <div>
            <h2>
              <PhoneCall size={16} /> Discador da {primeiro(EQUIPE.find((e) => e.id === dono)!.nome)}
            </h2>
            <p>Cadência de hoje primeiro, depois a base antiga. Uma ligação por lead por dia, nunca para quem pediu para parar.</p>
          </div>
        </div>

        <div className="rn-lg-controles">
          <div className="sc-seg" role="radiogroup" aria-label="Lista">
            {(
              [
                ["todas", "Tudo", contar()],
                ["cadencia", D.NOME_LISTA.cadencia, contar("cadencia")],
                ["base", D.NOME_LISTA.base, contar("base")],
              ] as [D.FiltroDiscador, string, number][]
            ).map(([id, nome, n]) => (
              <button key={id} role="radio" aria-checked={filtro === id} className={filtro === id ? "on" : ""} disabled={ativa} onClick={() => setFiltro(id)}>
                {nome} ({n})
              </button>
            ))}
          </div>
          <span className="sc-grow" />
          {(!sessao || sessao.estado === "fim") && (
            <button className="btn primary" onClick={iniciar} disabled={fila.silencio || !D.filtrarFila(fila, filtro).length} data-testid="discador-iniciar">
              <Play size={15} /> {sessao ? "Nova sessão" : "Iniciar discador"}
            </button>
          )}
          {sessao?.estado === "discando" && (
            <button className="btn" onClick={() => setSessao(D.pausar(sessao))} data-testid="discador-pausar">
              <Pause size={15} /> Pausar
            </button>
          )}
          {sessao?.estado === "pausado" && (
            <button className="btn primary" onClick={() => setSessao(D.continuar(sessao))} data-testid="discador-continuar">
              <Play size={15} /> Continuar discador
            </button>
          )}
          {sessao && ["discando", "pausado"].includes(sessao.estado) && (
            <button className="btn subtle" onClick={() => setSessao(D.encerrar(sessao))} data-testid="discador-encerrar">
              <Square size={14} /> Encerrar
            </button>
          )}
          {sessao && sessao.estado !== "discando" && sessao.estado !== "em_ligacao" && sessao.chamadas.length > 0 && (
            <button className="btn subtle" onClick={acoes.desfazerSessao} data-testid="discador-desfazer" title="Volta os leads ao que eram antes do discador começar">
              <Undo2 size={15} /> Desfazer sessão
            </button>
          )}
        </div>

        {resumo && (
          <div className="rn-lg-contagem" data-testid="discador-resumo" aria-live="polite">
            <span>
              <b>{resumo.discadas}</b> discadas
            </span>
            <span>
              <b>{resumo.atendidas}</b> atenderam
            </span>
            <span>
              <b>{resumo.naoAtendeu}</b> não atenderam
            </span>
            <span>
              <b>{resumo.caixaPostal}</b> caixa postal
            </span>
            <span>
              <b>{resumo.agendou}</b> {resumo.agendou === 1 ? "call marcada" : "calls marcadas"}
            </span>
            <span>
              <b>{resumo.restantes}</b> na fila
            </span>
          </div>
        )}

        {sessao?.estado === "discando" && leadAtual && atual && (
          <div className="rn-lg-chamando" data-testid="discador-chamando" aria-live="polite">
            <span className="rn-lg-toque" aria-hidden="true">
              <PhoneCall size={18} />
            </span>
            <span>
              Chamando <b>{leadAtual.nome}</b>
              <small>
                {atual.motivo} · {sessao.pos + 1} de {sessao.fila.length}
              </small>
            </span>
          </div>
        )}

        {sessao?.estado === "em_ligacao" && leadAtual && atual && (
          <FichaLigacao
            key={leadAtual.id}
            lead={leadAtual}
            leads={leads}
            scripts={scripts}
            posicao={atual}
            salvar={(resultado, minutos, nota, horario) => {
              const ok = acoes.salvarAtendida(
                leadAtual.id,
                D.payloadDaLigacao(atual, resultado, minutos),
                nota.trim() || `Ligação pelo discador: ${nomeResultadoLigacao(resultado).toLowerCase()}.`,
                horario,
              );
              if (ok) setSessao(D.concluirAtendida(sessao, resultado));
            }}
            parar={(minutos) => {
              const ok = acoes.parar(leadAtual.id, D.payloadDaLigacao(atual, "sem_interesse", minutos), "Ligação pelo discador: pediu para não receber mais contato.");
              if (ok) setSessao(D.concluirAtendida(sessao, "sem_interesse"));
            }}
            abrir={() => acoes.abrir(leadAtual.id)}
          />
        )}

        {sessao && sessao.estado !== "em_ligacao" && ultima?.desfecho === "atendeu" && ultima.resultado && leadUltima && (
          <PosLigacao lead={leadUltima} resultado={ultima.resultado} agendar={() => acoes.agendar(leadUltima.id)} abrir={() => acoes.abrir(leadUltima.id)} />
        )}

        {sessao?.estado === "fim" && (
          <p className="rn-aviso" data-testid="discador-fim">
            <span>
              Sessão encerrada: {resumo!.discadas} {resumo!.discadas === 1 ? "ligação" : "ligações"}, {resumo!.atendidas}{" "}
              {resumo!.atendidas === 1 ? "atendida" : "atendidas"} e {resumo!.agendou} {resumo!.agendou === 1 ? "call marcada" : "calls marcadas"}. Tudo ficou no
              histórico de cada lead e no painel.
            </span>
          </p>
        )}

        <h3 className="rn-sub">{sessao ? "Nesta sessão" : "Na fila agora"}</h3>
        {linhas.length ? (
          <ol className="rn-lg-fila" data-testid="discador-fila">
            {linhas.map((p, i) => {
              const l = leads.find((x) => x.id === p.lead_id);
              if (!l) return null;
              const st = statusDaLinha(sessao, i, p.lead_id);
              const agora = sessao && i === sessao.pos && ["discando", "em_ligacao"].includes(sessao.estado);
              return (
                <li key={p.lead_id} className={agora ? "on" : ""} data-testid={`discador-${p.lead_id}`}>
                  <span className="rn-lg-n">{i + 1}</span>
                  <span className="rn-lg-quem">
                    <b>{l.nome}</b>
                    <small>
                      {p.motivo} · {nomeEtapa(l.etapa)} · {l.especialidade}
                    </small>
                  </span>
                  <Pill tone={st.tom}>{st.texto}</Pill>
                </li>
              );
            })}
          </ol>
        ) : (
          <div className="empty" data-testid="discador-vazio">
            <PhoneOff size={18} />
            <p>Nenhuma ligação na fila desta lista.</p>
          </div>
        )}

        {fila.fora.length > 0 && (
          <details className="rn-lg-fora" data-testid="discador-fora">
            <summary>
              Fora da fila: {fila.fora.length} {fila.fora.length === 1 ? "lead" : "leads"} ({contagemFora.map(([m, n]) => `${D.NOME_FORA[m].toLowerCase()}: ${n}`).join(", ")})
            </summary>
            <ul>
              {fila.fora.map((x) => (
                <li key={x.lead.id + x.motivo}>
                  {x.lead.nome} <small>{D.NOME_FORA[x.motivo]}</small>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>

      <section className="panel" data-testid="ligacoes-de-hoje">
        <div className="panel-head">
          <div>
            <h2>Ligações de hoje</h2>
            <p>Tudo o que entrou no histórico hoje, pelo discador ou registrado na conversa.</p>
          </div>
          <Pill>{hoje.length}</Pill>
        </div>
        {hoje.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Quando</th>
                  <th>Lead</th>
                  <th>SDR</th>
                  <th>Resultado</th>
                  <th>Duração</th>
                  <th>Como</th>
                </tr>
              </thead>
              <tbody>
                {hoje.map(({ lead: l, e }) => (
                  <tr key={e.id}>
                    <td>{data(e.em)}</td>
                    <td>
                      <button className="text-button" onClick={() => acoes.abrir(l.id)}>
                        {l.nome}
                      </button>
                    </td>
                    <td>{primeiro(e.autor.nome)}</td>
                    <td>{e.payload?.resultado ? nomeResultadoLigacao(e.payload.resultado) : e.atendida ? "Atendida" : "Não atendida"}</td>
                    <td>{e.atendida && e.duracao ? `${Math.round(e.duracao / 60)} min` : "—"}</td>
                    <td>{e.payload?.discador ? "Discador" : "Na conversa"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="rn-nota">Nenhuma ligação hoje.</p>
        )}
      </section>
    </div>
  );
}

function FichaLigacao({
  lead,
  leads,
  scripts,
  posicao,
  salvar,
  parar,
  abrir,
}: {
  lead: Lead;
  leads: Lead[];
  scripts: Script[];
  posicao: D.PosicaoFila;
  salvar: (resultado: ResultadoLigacao, minutos: number, nota: string, horario?: string) => void;
  parar: (minutos: number) => void;
  abrir: () => void;
}) {
  const f = useMemo(() => D.fichaDaLigacao(lead, leads, scripts), [lead, leads, scripts]);
  const [resultado, setResultado] = useState<ResultadoLigacao>("agendou");
  const [minutos, setMinutos] = useState(String(D.duracaoSugerida(lead.id)));
  const [nota, setNota] = useState("");
  const [seg, setSeg] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => setSeg((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, []);
  const min = Math.max(1, Number(minutos) || 1);
  const sdr = EQUIPE.find((e) => e.id === lead.sdr_id);
  return (
    <div className="rn-lg-ficha" data-testid="em-ligacao">
      <div className="rn-lg-ficha-topo">
        <span className="avatar">
          {lead.nome
            .split(" ")
            .map((p) => p[0])
            .slice(0, 2)
            .join("")}
        </span>
        <div>
          <h3>
            {lead.nome} <Pill tone="green">Atendeu</Pill>
          </h3>
          <p>
            {lead.especialidade} · {lead.cidade} · {lead.origem}
            {lead.sub_origem ? ` (${lead.sub_origem})` : ""} · {nomeEtapa(lead.etapa)} · {sdr ? primeiro(sdr.nome) : "SDR"}
          </p>
        </div>
        <span className="rn-lg-tempo" aria-label="Tempo de ligação">
          {String(Math.floor(seg / 60)).padStart(2, "0")}:{String(seg % 60).padStart(2, "0")}
        </span>
      </div>
      <p className="rn-lg-porque">
        <b>Por que agora:</b> {posicao.motivo}.
        {f.ultima && (
          <>
            {" "}
            Última mensagem do lead, {data(f.ultima.em)}
            {f.esperaMin !== null ? `, esperando resposta há ${duracao(f.esperaMin)}` : ""}: “{f.ultima.texto}”
          </>
        )}
      </p>

      <div className="rn-lg-grade">
        <div className="rn-lg-bloco" data-testid="ficha-dor">
          <h4>O que já contou</h4>
          {f.dor ? <p>{f.dor}</p> : <p className="muted">Sem dor registrada: comece pela pergunta de dor do roteiro.</p>}
          {f.desejo && <p>{f.desejo}</p>}
          {f.respostas.length > 0 && (
            <dl>
              {f.respostas.map((r) => (
                <div key={r.rotulo}>
                  <dt>{r.rotulo}</dt>
                  <dd>{r.valor}</dd>
                </div>
              ))}
            </dl>
          )}
          {f.proximo && <p className="rn-nota">Próximo passo combinado: {f.proximo}.</p>}
        </div>

        <div className="rn-lg-bloco" data-testid="ficha-bant">
          <h4>BANT</h4>
          <ul className="rn-lg-bant">
            {f.bant.map((b) => (
              <li key={b.id} title={b.resumo || undefined}>
                <span>{b.nome}</span>
                <Pill tone={b.status === "colhido" ? "green" : b.status === "parcial" ? "amber" : "red"}>{D.NOME_STATUS_BANT[b.status]}</Pill>
              </li>
            ))}
          </ul>
          <p className="rn-nota">{f.faltam.length ? `Pergunte na ligação: ${f.faltam.join(", ")}.` : "BANT completo: dá para marcar a call."}</p>
        </div>

        <div className="rn-lg-bloco" data-testid="ficha-objecoes">
          <h4>Objeções e quem decide</h4>
          {f.objecoes.length ? (
            <ul className="rn-lg-lista">
              {f.objecoes.map((o) => (
                <li key={o.texto}>
                  “{o.texto}” <small>{o.tratada ? "já tratada" : "ainda não tratada"}</small>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">Nenhuma objeção registrada.</p>
          )}
          {f.resposta && (
            <p className="rn-nota">
              Resposta aprovada para {f.resposta.objecao}: <b>{f.resposta.script.titulo}</b>.
            </p>
          )}
          <p className="rn-nota">
            {f.decisor
              ? `Quem decide junto: ${f.decisor}. Chame para a call.`
              : f.decisorColhido
                ? "Quem decide já está no BANT. Confirme na agenda ao marcar."
                : "Quem decide ainda não foi colhido: pergunte antes de marcar."}
          </p>
          <div className="rn-lg-prova" data-testid="ficha-prova">
            <h4>Prova para citar</h4>
            {f.prova ? (
              <p>
                {NOME_TIPO_PROVA[f.prova.tipo]}: {f.prova.titulo} <small>({f.prova.especialidade === "Todas" ? "geral" : f.prova.especialidade})</small>
              </p>
            ) : (
              <p className="muted">Sem prova autorizada para esta especialidade.</p>
            )}
            <p className="rn-nota">Só prova com autorização. O arquivo vai depois, pela conversa.</p>
          </div>
        </div>

        <div className="rn-lg-bloco rn-lg-largo" data-testid="ficha-roteiro">
          <h4>Roteiro aprovado da ligação</h4>
          {f.roteiro ? (
            <ol className="rn-lg-roteiro">
              {f.roteiro.linhas.map((t) => (
                <li key={t}>{t.replace(/^\d+\.\s*/, "")}</li>
              ))}
            </ol>
          ) : (
            <p className="muted">Sem roteiro aprovado de ligação. O gestor cria na biblioteca de scripts.</p>
          )}
        </div>

        <div className="rn-lg-bloco" data-testid="ficha-agenda">
          <h4>Marcar a call</h4>
          <p className="rn-nota">Livres na agenda do closer:</p>
          <div className="rn-livres">
            {f.horarios.map((h) => (
              <button key={h} type="button" className="btn subtle" onClick={() => salvar("agendou", min, nota, h)}>
                <CalendarPlus size={14} /> {textoHorario(h)}
              </button>
            ))}
          </div>
          <p className="rn-nota">A SDR marca. A agenda do CRM confere a janela do closer e o horário livre.</p>
        </div>
      </div>

      <form
        className="form-grid rn-lg-resultado"
        onSubmit={(e) => {
          e.preventDefault();
          salvar(resultado, min, nota);
        }}
      >
        <fieldset className="full seg-field" data-testid="discador-resultado">
          <legend>Como terminou</legend>
          {ATENDIDAS.map((r) => (
            <label key={r.id} className={resultado === r.id ? "on" : ""}>
              <input type="radio" name="resultado-discador" value={r.id} checked={resultado === r.id} onChange={() => setResultado(r.id)} />
              {r.nome}
            </label>
          ))}
        </fieldset>
        <label>
          Duração em minutos
          <input type="number" min="1" max="120" required value={minutos} onChange={(e) => setMinutos(e.target.value)} />
        </label>
        <label className="full">
          Anotação (opcional)
          <textarea value={nota} onChange={(e) => setNota(e.target.value)} placeholder="O que ficou combinado? Para detalhar, grave um resumo falado depois." />
        </label>
        <div className="full rn-lg-acoes">
          <button type="button" className="btn subtle" onClick={abrir}>
            <MessageSquare size={15} /> Abrir conversa
          </button>
          <button type="button" className="btn subtle" onClick={() => parar(min)} data-testid="discador-parar">
            <Ban size={15} /> Pediu para não ligar mais
          </button>
          <span className="sc-grow" />
          <button className="btn primary" type="submit" data-testid="discador-salvar">
            {resultado === "agendou" ? (
              <>
                <CalendarPlus size={15} /> Salvar e marcar a call
              </>
            ) : (
              <>
                <Check size={15} /> Salvar e seguir
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

function PosLigacao({ lead, resultado, agendar, abrir }: { lead: Lead; resultado: ResultadoLigacao; agendar: () => void; abrir: () => void }) {
  const call = lead.calls.find((c) => c.status === "agendada" && c.criada_em === REGUA.agora);
  return (
    <div className="rn-aviso rn-lg-pos" data-testid="discador-pos">
      <p>
        {resultado === "agendou" ? <CalendarPlus size={15} /> : resultado === "sem_interesse" ? <Voicemail size={15} /> : <RotateCcw size={15} />}
        <span>
          Última atendida: <b>{lead.nome}</b>, {nomeResultadoLigacao(resultado).toLowerCase()}.
          {resultado === "agendou" && (call ? ` Call marcada para ${textoHorario(call.inicio)}.` : " A call ainda não está na agenda.")}
          {lead.nao_contatar && " Pediu para não receber mais contato: saiu de todas as filas."}
        </span>
      </p>
      <span className="rn-acoes">
        {resultado === "agendou" && !call && !lead.nao_contatar && (
          <button className="btn" onClick={agendar} data-testid="discador-marcar">
            <CalendarPlus size={15} /> Marcar a call
          </button>
        )}
        <button className="text-button" onClick={abrir}>
          Abrir conversa
        </button>
      </span>
    </div>
  );
}
