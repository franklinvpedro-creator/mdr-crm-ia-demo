/**
 * Painel do gestor com os indicadores da reunião de 13/11: calls e resultado,
 * sinal, indicação por SDR, ligações, Social Seller, plantão, trocas de SDR e
 * capacidade. Cada fase acrescenta o seu bloco.
 * Número individual por SDR é só do gestor. Sem ranking.
 * Autor: Pedro.
 */
import type { ReactNode } from "react";
import { ClipboardCheck } from "lucide-react";
import type { Lead } from "../modelo";
import { EQUIPE, REGUA, nomeEtapa } from "../config";
import { callsParaMarcar, callsSemResultado, resumoCalls, resumoCallsPorSdr } from "../regras/calls";
import { resumoPlantao } from "../regras/plantao";
import { capacidades, historicoTrocas } from "../regras/trocas";
import { NOME_ESTADO_SINAL, resumoSinais, sinais } from "../regras/sinal";
import { indicacaoPorSdr, SCRIPTS_INDICACAO } from "../regras/indicacao";
import { RESULTADOS_LIGACAO, ligacoesPorSdr } from "../regras/ligacoes";
import { operacaoPorSdr } from "../regras/aquisicao";
import { METAS_SOCIAL, SOCIAL_SELLER, resumoSocialSeller, type Abordagem } from "../regras/social-seller";
import type { Script } from "../regras/scripts";
import { data } from "./ui";

export type AcoesPainelReuniao = {
  abrir: (id: string) => void;
  registrarSinal: (leadId: string, callId: string) => void;
  naoFechou: (leadId: string) => void;
  marcar: (leadId: string, callId: string, status: "realizada" | "no_show") => void;
  registrarRestante: (leadId: string, callId: string) => void;
  desistiu: (leadId: string) => void;
  recuperacao: (leadId: string, resultado: "recuperou" | "nao_recuperou") => void;
};

const pct = (n: number | null) => (n === null ? "sem dado" : `${n}%`);

export function PainelReuniao({
  leads,
  acoes,
  extra,
  scriptsIndicacao = SCRIPTS_INDICACAO,
  social,
  sdr = "todos",
}: {
  leads: Lead[];
  acoes: AcoesPainelReuniao;
  extra?: ReactNode;
  /** Ids dos scripts de indicação (os criados na App contam também). */
  scriptsIndicacao?: Set<string>;
  /** Abordagens e scripts para o bloco da Social Seller. */
  social?: { abordagens: Abordagem[]; scripts: Script[] };
  sdr?: string;
}) {
  const geral = resumoCalls(leads);
  const porSdr = resumoCallsPorSdr(leads).filter(x => sdr === "todos" || x.sdr === sdr);
  const semResultado = callsSemResultado(leads);
  const paraMarcar = callsParaMarcar(leads);
  const plantao = resumoPlantao(leads);
  const trocas = historicoTrocas(leads).filter((t) => !t.banco);
  const cap = capacidades(leads);
  const sdrs = EQUIPE.filter((e) => e.papel === "sdr" && (sdr === "todos" || e.id === sdr));
  return (
    <section className="panel rn-painel rn-painel-reuniao" aria-label="Operação comercial do recorte" data-testid="painel-reuniao">
      <div className="panel-head">
        <div>
          <h2>
            <ClipboardCheck size={17} /> Operação comercial
          </h2>
          <p>Calls, plantão, trocas e carga dos leads no recorte selecionado. Relógio da demo: {data(REGUA.agora, true)}.</p>
        </div>
      </div>

      <h3 className="rn-sub">Calls</h3>
      <div className="table-scroll">
        <table data-testid="calls-por-sdr">
          <thead>
            <tr>
              <th>SDR</th>
              <th>Agendadas</th>
              <th>Realizadas</th>
              <th>No-show</th>
              <th>Remarcadas</th>
              <th>Canceladas</th>
              <th>Comparecimento</th>
              <th>Fechou</th>
              <th>Não fechou</th>
              <th>Sem resultado</th>
            </tr>
          </thead>
          <tbody>
            {[...porSdr, { sdr: "geral", nome: "Geral", ...geral }].map((r) => (
              <tr key={r.sdr}>
                <td>{r.sdr === "geral" ? <b>Geral</b> : r.nome.split(" ")[0]}</td>
                <td>{r.agendada}</td>
                <td>{r.realizadas}</td>
                <td>{r.no_show}</td>
                <td>{r.remarcada}</td>
                <td>{r.cancelada}</td>
                <td>{pct(r.comparecimento)}</td>
                <td>{r.fechou}</td>
                <td>{r.nao_fechou}</td>
                <td>{r.sem_resultado}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="rn-nota">
        {geral.automaticas} {geral.automaticas === 1 ? "call foi marcada sozinha" : "calls foram marcadas sozinhas"} pela presença na sala da
        reunião. Na versão real, a presença vem da ferramenta de reunião.
      </p>
      {(semResultado.length > 0 || paraMarcar.length > 0) && (
        <div className="table-scroll" data-testid="calls-pendentes">
          <table>
            <thead>
              <tr>
                <th>Lead</th>
                <th>Call</th>
                <th>O que falta</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {paraMarcar.map(({ lead, call }) => (
                <tr key={call.id} data-testid={`marcar-${call.id}`}>
                  <td>
                    <button className="text-button" onClick={() => acoes.abrir(lead.id)}>
                      {lead.nome}
                    </button>
                  </td>
                  <td>{data(call.inicio, true)}</td>
                  <td>Sem presença registrada: marcar</td>
                  <td>
                    <div className="rn-acoes">
                      <button className="btn subtle" onClick={() => acoes.marcar(lead.id, call.id, "realizada")}>
                        Realizada
                      </button>
                      <button className="btn subtle" onClick={() => acoes.marcar(lead.id, call.id, "no_show")}>
                        No-show
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {semResultado.map(({ lead, call }) => (
                <tr key={call.id} data-testid={`resultado-${call.id}`}>
                  <td>
                    <button className="text-button" onClick={() => acoes.abrir(lead.id)}>
                      {lead.nome}
                    </button>
                  </td>
                  <td>{data(call.inicio, true)}</td>
                  <td>Realizada, sem resultado: fechou ou não?</td>
                  <td>
                    <div className="rn-acoes">
                      <button className="btn subtle" onClick={() => acoes.registrarSinal(lead.id, call.id)}>
                        Registrar sinal
                      </button>
                      <button className="btn subtle" onClick={() => acoes.naoFechou(lead.id)}>
                        Não fechou
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h3 className="rn-sub">Sinal</h3>
      {(() => {
        const r = resumoSinais(leads);
        const lista = sinais(leads);
        const moeda = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
        return (
          <>
            <p className="rn-nota" data-testid="resumo-sinais">
              {r.pagos} {r.pagos === 1 ? "sinal pago" : "sinais pagos"} ({moeda(r.valor)} fictício). {r.converteu} converteram em venda
              {r.conversao !== null ? ` (${r.conversao}%)` : ""}, {r.emAberto} em aberto, {r.desistiu} {r.desistiu === 1 ? "desistiu" : "desistiram"} e
              esperam recuperação, {r.recuperado} recuperados.
            </p>
            {lista.length > 0 && (
              <div className="table-scroll">
                <table data-testid="lista-sinais">
                  <thead>
                    <tr>
                      <th>Lead</th>
                      <th>SDR</th>
                      <th>Sinal</th>
                      <th>Situação</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {lista.map((x) => {
                      const call = x.lead.pagamentos[0]?.call_id || x.lead.calls.at(-1)?.id || "";
                      return (
                        <tr key={x.lead.id} data-testid={`sinal-${x.lead.id}`} data-estado={x.estado}>
                          <td>
                            <button className="text-button" onClick={() => acoes.abrir(x.lead.id)}>
                              {x.lead.nome}
                            </button>
                          </td>
                          <td>{x.sdr.split(" ")[0]}</td>
                          <td>
                            {moeda(x.valor)} <small>há {x.dias} {x.dias === 1 ? "dia" : "dias"}</small>
                          </td>
                          <td>
                            {NOME_ESTADO_SINAL[x.estado]}
                            {x.motivo && <small> · {x.motivo}</small>}
                          </td>
                          <td>
                            <div className="rn-acoes">
                              {(x.estado === "em_aberto" || x.estado === "recuperado") && (
                                <>
                                  <button className="btn subtle" onClick={() => acoes.registrarRestante(x.lead.id, call)}>
                                    Pagou o restante
                                  </button>
                                  <button className="btn subtle" onClick={() => acoes.desistiu(x.lead.id)}>
                                    Desistiu
                                  </button>
                                </>
                              )}
                              {x.estado === "desistiu" && (
                                <>
                                  <button className="btn subtle" onClick={() => acoes.recuperacao(x.lead.id, "recuperou")}>
                                    Recuperou
                                  </button>
                                  <button className="btn subtle" onClick={() => acoes.recuperacao(x.lead.id, "nao_recuperou")}>
                                    Não recuperou
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        );
      })()}

      <h3 className="rn-sub">Indicação por SDR</h3>
      {(() => {
        const linhas = indicacaoPorSdr(
          leads,
          sdrs.map((s) => s.id),
          scriptsIndicacao,
        );
        return (
          <>
            <div className="table-scroll">
              <table data-testid="indicacao-por-sdr">
                <thead>
                  <tr>
                    <th>SDR</th>
                    <th>Clientes na carteira</th>
                    <th>Pediu indicação</th>
                    <th>Responderam</th>
                    <th>Indicações obtidas</th>
                    <th>Viraram venda</th>
                    <th>Indicados atendidos</th>
                  </tr>
                </thead>
                <tbody>
                  {linhas.map((r) => (
                    <tr key={r.sdr} data-testid={`indicacao-${r.sdr}`}>
                      <td>{EQUIPE.find((e) => e.id === r.sdr)!.nome.split(" ")[0]}</td>
                      <td>{r.clientes}</td>
                      <td>{r.pedidos}</td>
                      <td>{r.responderam}</td>
                      <td>{r.obtidas}</td>
                      <td>{r.vendas}</td>
                      <td>
                        {r.recebidos} <small>({r.comIndicador} com quem indicou)</small>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="rn-nota">
              Conta como pedido o script de indicação enviado ou o pedido registrado na conversa (por ligação, por exemplo). Indicação obtida é o
              lead novo ligado ao cliente que indicou.
            </p>
          </>
        );
      })()}

      <h3 className="rn-sub">Ligações</h3>
      {(() => {
        const linhas = ligacoesPorSdr(
          leads,
          sdrs.map((s) => s.id),
        );
        return (
          <>
            <div className="table-scroll">
              <table data-testid="ligacoes-por-sdr">
                <thead>
                  <tr>
                    <th>SDR</th>
                    <th>Ligações</th>
                    <th>Atendidas</th>
                    <th>Duração média</th>
                    {RESULTADOS_LIGACAO.map((r) => (
                      <th key={r.id}>{r.nome}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {linhas.map((r) => (
                    <tr key={r.sdr} data-testid={`ligacoes-${r.sdr}`}>
                      <td>{EQUIPE.find((e) => e.id === r.sdr)!.nome.split(" ")[0]}</td>
                      <td>{r.ligacoes}</td>
                      <td>
                        {r.atendidas} <small>({pct(r.pctAtendidas)})</small>
                      </td>
                      <td>{r.duracaoMedia === null ? "sem dado" : `${r.duracaoMedia.toLocaleString("pt-BR")} min`}</td>
                      {RESULTADOS_LIGACAO.map((x) => (
                        <td key={x.id}>{r.porResultado[x.id]}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="rn-nota">
              Ligações pelo WhatsApp registradas na conversa, com resultado. Gravação, transcrição e resumo automáticos dependem da integração com
              o WhatsApp ou a telefonia; na demo, o resumo falado faz esse papel.
            </p>
          </>
        );
      })()}

      {social && (() => {
        const r = resumoSocialSeller(social.abordagens, leads, social.scripts);
        return (
          <>
            <h3 className="rn-sub">Social Seller</h3>
            <div className="table-scroll">
              <table data-testid="social-seller-resumo">
                <thead>
                  <tr>
                    <th>Quem</th>
                    <th>Hoje</th>
                    <th>Dias úteis na meta</th>
                    <th>Abordagens na semana</th>
                    <th>Respostas</th>
                    <th>Conversas</th>
                    <th>Leads</th>
                    <th>Calls</th>
                    <th>Aqueceu antes do Direct</th>
                    <th>Direct com script</th>
                    <th>Bônus</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>{SOCIAL_SELLER.nome.split(" ")[0]}</td>
                    <td>
                      {r.hoje} de {r.metaDia}
                    </td>
                    <td>
                      {r.diasNaMeta} de {r.diasUteis}
                    </td>
                    <td>{r.semana}</td>
                    <td>
                      {r.respostas} <small>({pct(r.pctRespostas)})</small>
                    </td>
                    <td>{r.conversas}</td>
                    <td>{r.leads}</td>
                    <td>{r.calls}</td>
                    <td>{pct(r.pctAquecidas)}</td>
                    <td>{r.scriptsAprovados ? pct(r.pctComScript) : "sem script aprovado"}</td>
                    <td>A definir</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="rn-nota">
              Metas em proposta: {METAS_SOCIAL.abordagensDia} abordagens por dia, {METAS_SOCIAL.respostasPct}% de resposta e {METAS_SOCIAL.leadsSemana}{" "}
              leads por semana. A regra de bônus fica para definir com a liderança; os números acima servem de base.
            </p>
          </>
        );
      })()}

      <h3 className="rn-sub">Operação por SDR, últimos 7 dias</h3>
      <div className="table-scroll">
        <table data-testid="operacao-7dias">
          <thead>
            <tr>
              <th>SDR</th>
              <th>Leads recebidos</th>
              <th>Contatos feitos</th>
              <th>1ª resposta (mediana)</th>
              <th>Em até 5 min</th>
              <th>Perdas</th>
              <th>Onde mais perdeu</th>
            </tr>
          </thead>
          <tbody>
            {operacaoPorSdr(
              leads,
              sdrs.map((s) => s.id),
            ).map((r) => (
              <tr key={r.sdr} data-testid={`operacao-${r.sdr}`}>
                <td>{EQUIPE.find((e) => e.id === r.sdr)!.nome.split(" ")[0]}</td>
                <td>{r.recebidos}</td>
                <td>{r.contatos}</td>
                <td>{r.primeiraResposta === null ? "sem dado" : `${r.primeiraResposta} min`}</td>
                <td>{pct(r.em5min)}</td>
                <td>{r.perdas}</td>
                <td>{r.etapaPerda ? `${nomeEtapa(r.etapaPerda.etapa)} (${r.etapaPerda.n})` : "sem perda"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="rn-nota">Os filtros do topo valem para todos os leads deste bloco. A atividade considera os últimos 7 dias desses leads.</p>

      <h3 className="rn-sub">Plantão, trocas e capacidade</h3>
      <div className="table-scroll">
        <table data-testid="operacao-por-sdr">
          <thead>
            <tr>
              <th>SDR</th>
              <th>Carga</th>
              <th>Trocas que saíram</th>
              <th>Trocas que chegaram</th>
            </tr>
          </thead>
          <tbody>
            {sdrs.map((s) => {
              const c = cap.find((x) => x.sdr === s.id)!;
              return (
                <tr key={s.id}>
                  <td>{s.nome.split(" ")[0]}</td>
                  <td>
                    {c.carga} de {c.capacidade} ({c.pct}%)
                  </td>
                  <td>{trocas.filter((t) => t.de === s.id).length}</td>
                  <td>{trocas.filter((t) => t.para === s.id).length}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="rn-nota" data-testid="resumo-plantao">
        Plantão: {plantao.total} {plantao.total === 1 ? "lead chegou" : "leads chegaram"} fora do horário. {plantao.atendidos} atendidos no prazo,{" "}
        {plantao.redistribuidos} redistribuídos, {plantao.abertos} em aberto e {plantao.filaManha} para a fila da manhã.
      </p>
      {extra}
    </section>
  );
}
