/**
 * Social Seller (reunião de 13/11, item 11): roteiro com aderência, meta do
 * dia, abordagens e resultados. Lead e call vêm do CRM. A Social Seller e os
 * números são fictícios; metas são proposta e o bônus fica a definir.
 * Autor: Pedro.
 */
import { useState } from "react";
import { AtSign, Plus, ScrollText } from "lucide-react";
import type { Lead } from "../modelo";
import type { Script } from "../regras/scripts";
import * as SS from "../regras/social-seller";
import { data } from "./ui";

const pct = (n: number | null) => (n === null ? "sem dado" : `${n}%`);

export function SocialSeller({
  leads,
  scripts,
  abordagens,
  registrar,
  criarScript,
  abrir,
  resumo = true,
}: {
  leads: Lead[];
  scripts: Script[];
  abordagens: SS.Abordagem[];
  /** Grava a abordagem, com Desfazer no aviso. */
  registrar: (a: SS.Abordagem) => void;
  criarScript: () => void;
  abrir?: (id: string) => void;
  /** Cabeçalho com a meta do dia. A aba Social Seller mostra o dela no topo. */
  resumo?: boolean;
}) {
  const r = SS.resumoSocialSeller(abordagens, leads, scripts);
  const aprovados = SS.scriptsDoSocial(scripts);
  const [perfil, setPerfil] = useState("");
  const [tipo, setTipo] = useState<SS.TipoAbordagem>("direct");
  const [aquecida, setAquecida] = useState(true);
  const [script, setScript] = useState("");
  const [resultado, setResultado] = useState<SS.ResultadoAbordagem>("sem_resposta");
  const [erro, setErro] = useState("");
  const ultimas = [...abordagens].sort((a, b) => b.em.localeCompare(a.em)).slice(0, 8);
  const aderencia: Record<string, string> = {
    aquecer: `${pct(r.pctAquecidas)} dos Directs`,
    comentar: `${r.porTipo.find((t) => t.tipo === "comentario")!.n} na semana`,
    direct: r.scriptsAprovados ? `${pct(r.pctComScript)} dos Directs` : "Sem script aprovado",
    convite: `${r.leads} ${r.leads === 1 ? "lead" : "leads"} na semana`,
  };
  return (
    <section className="panel au-h rn-social" data-testid="social-seller">
      <div className="panel-head">
        <div>
          <h2>
            <AtSign size={16} /> {resumo ? `Social Seller, ${SS.SOCIAL_SELLER.nome}` : "Roteiro e abordagens"}
          </h2>
          <p>
            {resumo
              ? "Abordagens no Instagram com roteiro. Lead e call vêm do CRM. Pessoa e números fictícios; metas em proposta e bônus a definir."
              : "Roteiro com aderência, registro de cada abordagem e as últimas do Direct."}
          </p>
        </div>
      </div>

      {resumo && (
      <div className="rn-grade" data-testid="social-meta">
        <div className="rn-ind-card">
          <span>Hoje</span>
          <b>
            {r.hoje} de {r.metaDia}
          </b>
          <small>abordagens, meta proposta</small>
        </div>
        <div className="rn-ind-card">
          <span>Respostas na semana</span>
          <b>{pct(r.pctRespostas)}</b>
          <small>
            {r.respostas} de {r.semana}, meta proposta {SS.METAS_SOCIAL.respostasPct}%
          </small>
        </div>
        <div className="rn-ind-card">
          <span>Resultados na semana</span>
          <b>{r.conversas}</b>
          <small>
            conversas, {r.leads} {r.leads === 1 ? "lead" : "leads"} e {r.calls} {r.calls === 1 ? "call" : "calls"}
          </small>
        </div>
      </div>
      )}

      <h3 className="rn-sub">Roteiro e aderência</h3>
      <ol className="rn-roteiro" data-testid="social-roteiro">
        {SS.ROTEIRO_SOCIAL.map((p) => (
          <li key={p.id}>
            <b>{p.nome}</b>
            <small>{p.detalhe}</small>
            <span className="rn-roteiro-n">{aderencia[p.id]}</span>
          </li>
        ))}
      </ol>
      {!aprovados.length && (
        <div className="rn-aviso" data-testid="social-sem-script">
          <p>
            Não há script aprovado para o Direct. Sem ele, a aderência ao roteiro fica sem medida. O gestor escreve e aprova na biblioteca.
          </p>
          <button className="btn subtle" onClick={criarScript}>
            <ScrollText size={15} /> Criar script do Direct
          </button>
        </div>
      )}
      <p className="rn-nota">
        Direct depois de aquecer o perfil: {pct(r.aquecimento.aquecidas)} de resposta. Sem aquecer: {pct(r.aquecimento.frias)}.
      </p>

      <h3 className="rn-sub">Registrar abordagem</h3>
      <form
        className="au-rodape"
        data-testid="social-form"
        onSubmit={(e) => {
          e.preventDefault();
          try {
            registrar(SS.novaAbordagem({ perfil, tipo, aquecida, script_id: script || null, resultado }));
            setPerfil("");
            setErro("");
          } catch (err) {
            setErro((err as Error).message);
          }
        }}
      >
        <label className="au-copy">
          Perfil
          <input className="input" value={perfil} onChange={(e) => setPerfil(e.target.value)} placeholder="@perfil.do.medico" data-testid="social-perfil" />
        </label>
        <label className="au-copy">
          Tipo
          <select className="input" value={tipo} onChange={(e) => setTipo(e.target.value as SS.TipoAbordagem)}>
            {SS.TIPOS_ABORDAGEM.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nome}
              </option>
            ))}
          </select>
        </label>
        <label className="au-copy">
          Script
          <select className="input" value={script} onChange={(e) => setScript(e.target.value)}>
            <option value="">Sem script</option>
            {aprovados.map((s) => (
              <option key={s.id} value={s.id}>
                {s.titulo}
              </option>
            ))}
          </select>
        </label>
        <label className="au-copy">
          Resultado
          <select className="input" value={resultado} onChange={(e) => setResultado(e.target.value as SS.ResultadoAbordagem)} data-testid="social-resultado">
            {SS.RESULTADOS_ABORDAGEM.map((x) => (
              <option key={x.id} value={x.id}>
                {x.nome}
              </option>
            ))}
          </select>
        </label>
        <label className="rn-check">
          <input type="checkbox" checked={aquecida} onChange={(e) => setAquecida(e.target.checked)} />
          Aqueci o perfil antes
        </label>
        <button className="btn primary" type="submit" data-testid="social-registrar">
          <Plus size={15} /> Registrar
        </button>
      </form>
      {erro && (
        <p className="form-error" role="alert">
          {erro}
        </p>
      )}

      <div className="table-scroll">
        <table data-testid="social-abordagens">
          <thead>
            <tr>
              <th>Quando</th>
              <th>Perfil</th>
              <th>Tipo</th>
              <th>Aqueceu</th>
              <th>Script</th>
              <th>Resultado</th>
            </tr>
          </thead>
          <tbody>
            {ultimas.map((a) => {
              const final = SS.resultadoFinal(a, leads);
              return (
                <tr key={a.id} data-testid={`abordagem-${a.id}`}>
                  <td>{data(a.em, true)}</td>
                  <td>@{a.perfil}</td>
                  <td>{SS.TIPOS_ABORDAGEM.find((t) => t.id === a.tipo)!.nome}</td>
                  <td>{a.tipo === "direct" ? (a.aquecida ? "Sim" : "Não") : ""}</td>
                  <td>{a.script_id ? scripts.find((s) => s.id === a.script_id)?.titulo || "Script fora da biblioteca" : "Sem script"}</td>
                  <td>
                    {a.lead_id && abrir ? (
                      <button className="text-button" onClick={() => abrir(a.lead_id!)}>
                        {SS.NOME_RESULTADO_FINAL[final]}
                      </button>
                    ) : (
                      SS.NOME_RESULTADO_FINAL[final]
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
