/**
 * Relatório "Scripts" no Painel: desempenho por script e por versão, com
 * amostra mínima, comparação lado a lado, lacunas de cobertura e objeções
 * sem resposta aprovada.
 * Autor: Pedro.
 */
import { useMemo, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import type { Lead } from "../modelo";
import { cobertura, grupoDaVariante, nomeCategoria, nomeStatus, type Script } from "../regras/scripts";
import { AMOSTRA_MINIMA, comparar, desempenho, objecoesSemResposta, usos, type Metricas } from "../regras/uso";
import { Pill } from "./ui";

const pctOu = (v: number | null) => (v === null ? null : `${Math.round(v)}%`);
function Valor({ v, base }: { v: string | null; base: number }) {
  return v === null ? (
    <span className="rs-peq" title={`Base de ${base}. Percentual a partir de ${AMOSTRA_MINIMA}.`}>
      amostra pequena
    </span>
  ) : (
    <>{v}</>
  );
}

export function RelatorioScripts({
  leads,
  scripts,
  abrirScript,
}: {
  leads: Lead[];
  scripts: Script[];
  abrirScript?: (id: string) => void;
}) {
  const tabela = useMemo(() => desempenho(leads, scripts), [leads, scripts]);
  const todos = useMemo(() => usos(leads), [leads]);
  const lac = cobertura(scripts).lacunas;
  const obj = objecoesSemResposta(leads, scripts);
  const opcoes = tabela.map((l) => ({
    id: `${l.script.id}@${l.versao ?? "todas"}`,
    rotulo: `${l.script.titulo}${l.versao !== null ? `, v${l.versao}` : ""}`,
    filtro: (u: { script_id: string; versao: number }) => u.script_id === l.script.id && (l.versao === null || u.versao === l.versao),
  }));
  const [a, setA] = useState(opcoes.find((o) => o.id.endsWith("@1"))?.id || opcoes[0]?.id);
  const [b, setB] = useState(opcoes.find((o) => o.id.endsWith("@2"))?.id || opcoes[1]?.id);
  const oa = opcoes.find((o) => o.id === a),
    ob = opcoes.find((o) => o.id === b);
  const cmp = oa && ob ? comparar({ rotulo: oa.rotulo, us: todos.filter(oa.filtro) }, { rotulo: ob.rotulo, us: todos.filter(ob.filtro) }) : null;
  const linhaCmp = (m: Metricas) => [
    ["Usos", String(m.usos), m.usos],
    ["Resposta em até 24 h", pctOu(m.resposta24), m.baseResposta],
    ["Agendamento em até 7 dias", pctOu(m.agendamento7), m.baseAgenda],
    ["Editadas pela SDR", pctOu(m.editadas), m.usos],
    ["Mediana até a resposta", m.medianaMin === null ? null : `${Math.round(m.medianaMin)} min`, m.usos],
  ] as const;
  return (
    <section className="panel full-panel rs" aria-label="Relatório de scripts" data-testid="relatorio-scripts">
      <div className="panel-head">
        <div>
          <h2>Scripts no uso</h2>
          <p>
            Usos por script e versão. Percentual só com pelo menos {AMOSTRA_MINIMA} na base; resposta conta 24 h e agendamento 7 dias depois da mensagem.
          </p>
        </div>
        <Pill tone="gold">Leitura da IA, dados fictícios</Pill>
      </div>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Script</th>
              <th>Versão</th>
              <th className="num">Usos</th>
              <th className="num">Resposta 24 h</th>
              <th className="num">Agendou em 7 dias</th>
              <th className="num">Editadas</th>
              <th className="num">Mediana até a resposta</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {tabela.map((l) => (
              <tr key={l.script.id + (l.versao ?? "")} className={l.versao !== null ? "rs-v" : ""}>
                <td>
                  {l.versao === null ? (
                    <>
                      <b>{l.script.titulo}</b>
                      <small>
                        {nomeCategoria(l.script.categoria)}, {nomeStatus(l.script.status).toLowerCase()}
                      </small>
                    </>
                  ) : (
                    <span className="rs-sub">só a versão {l.versao}</span>
                  )}
                </td>
                <td>{l.versao === null ? (l.script.historico.length > 1 ? "todas" : `v${l.script.versao}`) : `v${l.versao}`}</td>
                <td className="numeric">{l.m.usos}</td>
                <td className="numeric">
                  <Valor v={pctOu(l.m.resposta24)} base={l.m.baseResposta} />
                </td>
                <td className="numeric">
                  <Valor v={pctOu(l.m.agendamento7)} base={l.m.baseAgenda} />
                </td>
                <td className="numeric">
                  <Valor v={pctOu(l.m.editadas)} base={l.m.usos} />
                </td>
                <td className="numeric">
                  <Valor v={l.m.medianaMin === null ? null : `${Math.round(l.m.medianaMin)} min`} base={l.m.usos} />
                </td>
                <td>
                  {l.versao === null && abrirScript && (
                    <button className="icon-btn" aria-label={`Abrir ${l.script.titulo}`} onClick={() => abrirScript(l.script.id)}>
                      <ArrowUpRight size={15} />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {cmp && (
        <div className="rs-cmp">
          <div className="rs-cmp-h">
            <h3>Comparar</h3>
            <select className="input" aria-label="Primeiro lado" value={a} onChange={(e) => setA(e.target.value)}>
              {opcoes.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.rotulo}
                </option>
              ))}
            </select>
            <span className="sc-mini">com</span>
            <select className="input" aria-label="Segundo lado" value={b} onChange={(e) => setB(e.target.value)}>
              {opcoes.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.rotulo}
                </option>
              ))}
            </select>
            <Pill tone="amber">{cmp.aviso}</Pill>
          </div>
          <div className="rs-cmp-g">
            {[cmp.a, cmp.b].map((lado, k) => (
              <dl key={k} className="rs-lado">
                <dt className="rs-lado-t">{lado.rotulo}</dt>
                {linhaCmp(lado.m).map(([rot, v, base]) => (
                  <div key={rot}>
                    <dt>{rot}</dt>
                    <dd>
                      <Valor v={v} base={base} />
                      <small>base {base}</small>
                    </dd>
                  </div>
                ))}
              </dl>
            ))}
          </div>
        </div>
      )}
      <div className="rs-g2">
        <div>
          <h3>Lacunas de cobertura</h3>
          <ul className="sc-lac">
            {lac.map((l) => (
              <li key={l.texto}>{l.texto}</li>
            ))}
            {!lac.length && <li>Sem lacunas.</li>}
          </ul>
        </div>
        <div>
          <h3>Objeções nas conversas sem resposta aprovada</h3>
          <ul className="sc-lac">
            {obj.map((o) => (
              <li key={o.tipo}>
                <span>{o.tipo}</span>
                <span className="counter">
                  {o.n} {o.n === 1 ? "conversa" : "conversas"}
                </span>
              </li>
            ))}
            {!obj.length && <li>Todas as objeções que apareceram têm resposta aprovada.</li>}
          </ul>
        </div>
      </div>
      <Variantes scripts={scripts} tabela={tabela} />
    </section>
  );
}

/** Variantes A/B/C do mesmo passo lado a lado (reunião de 13/11). Só as aprovadas entram no revezamento. */
function Variantes({ scripts, tabela }: { scripts: Script[]; tabela: ReturnType<typeof desempenho> }) {
  const grupos = new Map<string, Script[]>();
  for (const s of scripts) if (s.variante && s.status !== "arquivado") grupos.set(grupoDaVariante(s), [...(grupos.get(grupoDaVariante(s)) || []), s]);
  if (!grupos.size) return null;
  return (
    <div className="table-scroll" data-testid="variantes-abc">
      <h3>Variantes A/B/C</h3>
      <table>
        <thead>
          <tr>
            <th>Passo</th>
            <th>Variante</th>
            <th>Script</th>
            <th>Situação</th>
            <th>Usos</th>
            <th>Resposta em até 24 h</th>
            <th>Agendamento em até 7 dias</th>
          </tr>
        </thead>
        <tbody>
          {[...grupos.values()].flatMap((g) =>
            g
              .sort((a, b) => a.variante!.localeCompare(b.variante!))
              .map((s, i) => {
                const m = tabela.find((l) => l.script.id === s.id && l.versao === null)?.m;
                return (
                  <tr key={s.id} data-testid={`variante-linha-${s.id}`}>
                    <td>{i === 0 ? nomeCategoria(s.categoria) : ""}</td>
                    <td>{s.variante}</td>
                    <td>{s.titulo}</td>
                    <td>{s.status === "aprovado" ? (g.filter((x) => x.status === "aprovado").length > 1 ? "Aprovada, em revezamento" : "Aprovada") : nomeStatus(s.status)}</td>
                    <td>{m ? m.usos : 0}</td>
                    <td>{m ? <Valor v={pctOu(m.resposta24)} base={m.baseResposta} /> : "sem uso"}</td>
                    <td>{m ? <Valor v={pctOu(m.agendamento7)} base={m.baseAgenda} /> : "sem uso"}</td>
                  </tr>
                );
              }),
          )}
        </tbody>
      </table>
      <p className="rn-nota">Quando duas ou mais variantes do mesmo passo estão aprovadas, cada lead recebe sempre a mesma. A comparação é indicativa.</p>
    </div>
  );
}
