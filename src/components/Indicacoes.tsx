/**
 * Tela Indicações: três categorias de quem indica (Embaixadores, Mentorados e
 * Tools), com código, links (ig.me e formulário), ranking por indicador e a
 * lista de indicados. O cliente da base que indica um colega entra em
 * Mentorados, sem código. Nenhum link é aberto daqui.
 * Reunião de 13/11: categorias e "Registrar quem indicou".
 * Autor: Pedro.
 */
import { useState } from "react";
import { Copy, Plus, UserCheck } from "lucide-react";
import type { Lead } from "../modelo";
import { EQUIPE, nomeEtapa } from "../config";
import * as IN from "../regras/indicacao";
import { Pill, data } from "./ui";
import { copiar } from "./area";

type Aba = IN.CategoriaIndicacao | "outros";
const pct = (n: number | null) => (n === null ? "sem dado" : `${n}%`);
const sdrNome = (id: string) => EQUIPE.find((e) => e.id === id)?.nome.split(" ")[0] || "Sem SDR";

export function Indicacoes({
  leads,
  avisar,
  abrir,
  registrar,
}: {
  leads: Lead[];
  avisar: (t: string, erro?: boolean) => void;
  abrir?: (id: string) => void;
  /** Grava quem indicou na ficha (edição da SDR). Devolve false se não deu. */
  registrar?: (leadId: string, campo: "ref" | "indicado_por", valor: string, texto: string) => boolean;
}) {
  const [indicadores, setIndicadores] = useState<IN.Indicador[]>(IN.INDICADORES);
  const [aba, setAba] = useState<Aba>("embaixador");
  const [nome, setNome] = useState("");
  const [categoriaNova, setCategoriaNova] = useState<IN.CategoriaIndicacao>("embaixador");
  const lista = IN.indicados(leads, indicadores);
  const resumo = IN.resumoCategorias(leads, indicadores);
  const copiarLink = async (t: string) => avisar((await copiar(t)) ? "Link copiado." : "Não deu para copiar. Selecione o link e use Ctrl C.", false);
  const daAba = lista.filter((x) => x.categoria === aba);
  const ranking = aba === "outros" ? [] : IN.rankingPorCategoria(leads, aba, indicadores);
  const semQuem = lista.filter((x) => !x.codigo);
  const clientes = leads.filter(IN.cliente);
  const [rLead, setRLead] = useState("");
  const [rQuem, setRQuem] = useState("");
  const trocarAba = (a: Aba) => {
    setAba(a);
    if (a !== "outros") setCategoriaNova(a);
  };
  const registrarQuem = () => {
    if (!registrar || !rLead || !rQuem) return;
    const lead = leads.find((l) => l.id === rLead)!;
    const [tipo, valor] = rQuem.split(":");
    const quem =
      tipo === "lead"
        ? leads.find((l) => l.id === valor)?.nome || valor
        : indicadores.find((i) => IN.refDoIndicador(i.categoria, i.codigo) === valor)?.nome || valor;
    const ok = registrar(lead.id, tipo === "lead" ? "indicado_por" : "ref", valor, `Quem indicou: ${quem}.`);
    if (ok) {
      setRLead("");
      setRQuem("");
    }
  };
  return (
    <div data-testid="tela-indicacoes">
      <div className="page-heading">
        <div>
          <h1>Indicações</h1>
          <p className="muted">
            Três origens de indicação: embaixadores, mentorados e Tools. O código no link diz quem indicou. Cliente da base que indica um colega
            entra em Mentorados.
          </p>
        </div>
      </div>

      <div className="rn-grade rn-ind-resumo" data-testid="resumo-indicacoes">
        {resumo.map((r) => (
          <button
            key={r.categoria}
            className={`rn-ind-card ${aba === r.categoria ? "on" : ""}`}
            onClick={() => trocarAba(r.categoria)}
            data-testid={`resumo-${r.categoria}`}
          >
            <span>{IN.nomeCategoria(r.categoria)}</span>
            <b>{r.indicados}</b>
            <small>
              {r.indicados === 1 ? "indicado" : "indicados"}, {r.vendas} {r.vendas === 1 ? "venda" : "vendas"}
              {r.conversao !== null ? ` (${r.conversao}%)` : ""}
            </small>
          </button>
        ))}
      </div>

      <div className="tabbar" role="tablist" aria-label="Categorias de indicação">
        {[...IN.CATEGORIAS_INDICACAO.map((c) => c.id), "outros" as const].map((c) => (
          <button
            key={c}
            role="tab"
            aria-selected={aba === c}
            className={aba === c ? "active" : ""}
            onClick={() => trocarAba(c)}
            data-testid={`ind-aba-${c}`}
          >
            {IN.nomeCategoria(c)}
            <span className="counter">{lista.filter((x) => x.categoria === c).length}</span>
          </button>
        ))}
      </div>

      {aba !== "outros" && (
        <section className="panel au-h">
          <div className="panel-head">
            <div>
              <h2>Ranking: {IN.nomeCategoria(aba)}</h2>
              <p>
                {IN.CATEGORIAS_INDICACAO.find((c) => c.id === aba)!.descricao} Vendas, depois calls, depois indicados. Só o gestor vê: é para saber
                quem agradecer.
              </p>
            </div>
          </div>
          <div className="table-scroll">
            <table data-testid={`ranking-${aba}`}>
              <thead>
                <tr>
                  <th>Quem indicou</th>
                  <th>Código</th>
                  <th className="au-num">Indicados</th>
                  <th className="au-num">Com call</th>
                  <th className="au-num">Vendas</th>
                  <th className="au-num">Conversão</th>
                  <th>Links</th>
                </tr>
              </thead>
              <tbody>
                {ranking.map((r) => {
                  const temCodigo = !!r.codigo && !r.cliente;
                  const links = temCodigo ? IN.linksDoIndicador(r.categoria, r.codigo!) : null;
                  const chave = r.codigo || "sem-codigo";
                  return (
                    <tr key={chave} data-testid={r.categoria === "embaixador" ? `embaixador-${chave}` : `indicador-${r.categoria}-${chave}`}>
                      <td>
                        <b>{r.nome}</b>
                        <small>{r.detalhe}</small>
                      </td>
                      <td>{temCodigo ? <Pill>{IN.refDoIndicador(r.categoria, r.codigo!)}</Pill> : r.cliente ? "Cliente" : ""}</td>
                      <td className="numeric">{r.indicados}</td>
                      <td className="numeric">{r.calls}</td>
                      <td className="numeric">{r.vendas}</td>
                      <td className="numeric">{pct(r.conversao)}</td>
                      <td className="au-acoes">
                        {links && (
                          <>
                            <button className="text-button" onClick={() => copiarLink(links.igme)} title={links.igme}>
                              <Copy size={13} /> ig.me
                            </button>
                            <button className="text-button" onClick={() => copiarLink(links.formulario)} title={links.formulario}>
                              <Copy size={13} /> Formulário
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="panel au-h">
        <div className="panel-head">
          <div>
            <h2>Indicados: {IN.nomeCategoria(aba)}</h2>
            <p>{aba === "outros" ? "Vieram por indicação, mas sem código e sem cliente da base ligado." : "Cada lead com quem indicou, etapa e SDR."}</p>
          </div>
        </div>
        {daAba.length ? (
          <div className="table-scroll">
            <table data-testid="indicados-lista">
              <thead>
                <tr>
                  <th>Lead</th>
                  <th>Indicado por</th>
                  <th>Etapa</th>
                  <th>SDR</th>
                  <th>Chegou</th>
                </tr>
              </thead>
              <tbody>
                {daAba.map((x) => (
                  <tr key={x.lead.id} data-testid={`indicado-${x.lead.id}`}>
                    <td>
                      {abrir ? (
                        <button className="text-button" onClick={() => abrir(x.lead.id)}>
                          {x.lead.nome}
                        </button>
                      ) : (
                        x.lead.nome
                      )}
                    </td>
                    <td>{x.indicador}</td>
                    <td>{nomeEtapa(x.lead.etapa)}</td>
                    <td>{sdrNome(x.lead.sdr_id)}</td>
                    <td>{data(x.lead.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="rn-nota">Nenhum indicado nesta categoria.</p>
        )}
      </section>

      {registrar && (
        <section className="panel au-h" data-testid="registrar-indicador">
          <div className="panel-head">
            <div>
              <h2>
                <UserCheck size={16} /> Registrar quem indicou
              </h2>
              <p>
                {semQuem.length
                  ? `${semQuem.length} ${semQuem.length === 1 ? "indicado está" : "indicados estão"} sem quem indicou. Escolha o código ou o cliente da base.`
                  : "Todos os indicados têm quem indicou."}
              </p>
            </div>
          </div>
          {semQuem.length > 0 && (
            <div className="au-rodape">
              <label className="au-copy">
                Lead
                <select className="input" value={rLead} onChange={(e) => setRLead(e.target.value)} data-testid="ri-lead">
                  <option value="">Escolha</option>
                  {semQuem.map((x) => (
                    <option key={x.lead.id} value={x.lead.id}>
                      {x.lead.nome} ({IN.nomeCategoria(x.categoria)})
                    </option>
                  ))}
                </select>
              </label>
              <label className="au-copy">
                Quem indicou
                <select className="input" value={rQuem} onChange={(e) => setRQuem(e.target.value)} data-testid="ri-quem">
                  <option value="">Escolha</option>
                  {IN.CATEGORIAS_INDICACAO.map((c) => (
                    <optgroup key={c.id} label={c.nome}>
                      {indicadores
                        .filter((i) => i.categoria === c.id)
                        .map((i) => (
                          <option key={i.codigo} value={`ref:${IN.refDoIndicador(i.categoria, i.codigo)}`}>
                            {i.nome} ({IN.refDoIndicador(i.categoria, i.codigo)})
                          </option>
                        ))}
                    </optgroup>
                  ))}
                  <optgroup label="Clientes da base">
                    {clientes.map((l) => (
                      <option key={l.id} value={`lead:${l.id}`}>
                        {l.nome}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </label>
              <button className="btn primary" disabled={!rLead || !rQuem} onClick={registrarQuem} data-testid="ri-registrar">
                <UserCheck size={15} /> Registrar
              </button>
            </div>
          )}
        </section>
      )}

      <section className="panel au-h">
        <div className="panel-head">
          <div>
            <h2>Novo código</h2>
            <p>O código sai do nome e nunca se repete. O prefixo diz a categoria: emb_, men_ ou tools_.</p>
          </div>
        </div>
        <div className="au-rodape">
          <label className="au-copy">
            Nome
            <input className="input" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Dra. Marta Calderon" />
          </label>
          <label className="au-copy">
            Categoria
            <select className="input" value={categoriaNova} onChange={(e) => setCategoriaNova(e.target.value as IN.CategoriaIndicacao)} data-testid="nova-categoria">
              {IN.CATEGORIAS_INDICACAO.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>
          </label>
          <button
            className="btn primary"
            disabled={!nome.trim()}
            onClick={() => {
              const codigo = IN.gerarCodigo(
                nome,
                indicadores.filter((i) => i.categoria === categoriaNova).map((i) => i.codigo),
              );
              setIndicadores([...indicadores, { categoria: categoriaNova, codigo, nome: nome.trim(), especialidade: "Não informada", desde: "2026-11-12" }]);
              setNome("");
              trocarAba(categoriaNova);
              avisar(`Código ${codigo} criado (${IN.refDoIndicador(categoriaNova, codigo)}). Os links já estão na tabela.`);
            }}
          >
            <Plus size={15} /> Gerar código
          </button>
        </div>
      </section>
    </div>
  );
}
