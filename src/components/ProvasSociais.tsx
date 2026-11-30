/**
 * Biblioteca de provas sociais (reunião de 13/11, item 14): prints, áudios e
 * vídeos por especialidade, com autorização, usos e resposta. Na demo, só
 * títulos; o arquivo real e a autorização entram na versão de produção.
 * Autor: Pedro.
 */
import { useState } from "react";
import type { Lead } from "../modelo";
import { NOME_TIPO_PROVA, PROVAS, metricasProvas } from "../regras/provas";
import { Pill } from "./ui";

export function ProvasSociais({ leads }: { leads: Lead[] }) {
  const [esp, setEsp] = useState("todas");
  const especialidades = [...new Set(PROVAS.map((p) => p.especialidade))].sort();
  const linhas = metricasProvas(leads).filter((m) => esp === "todas" || m.prova.especialidade === esp || m.prova.especialidade === "Todas");
  return (
    <section className="panel au-h" data-testid="provas-sociais">
      <div className="panel-head">
        <div>
          <h2>Provas sociais</h2>
          <p>
            Prints, áudios e vídeos de alunos por especialidade. Só prova com autorização registrada aparece na conversa. Exemplos fictícios: na
            versão real, o arquivo sobe aqui com a autorização.
          </p>
        </div>
        <label className="au-copy">
          Especialidade
          <select className="input" value={esp} onChange={(e) => setEsp(e.target.value)} data-testid="provas-especialidade">
            <option value="todas">Todas</option>
            {especialidades
              .filter((e) => e !== "Todas")
              .map((e) => (
                <option key={e} value={e}>
                  {e}
                </option>
              ))}
          </select>
        </label>
      </div>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Prova</th>
              <th>Tipo</th>
              <th>Especialidade</th>
              <th>Autorização</th>
              <th className="au-num">Usos</th>
              <th className="au-num">Resposta em até 24 h</th>
            </tr>
          </thead>
          <tbody>
            {linhas.map(({ prova: p, usos, respostas, pct }) => (
              <tr key={p.id} data-testid={`prova-${p.id}`}>
                <td>
                  <b>{p.titulo}</b>
                  <small>
                    {p.area}
                    {p.duracao ? `, ${p.duracao}` : ""}
                  </small>
                </td>
                <td>{NOME_TIPO_PROVA[p.tipo]}</td>
                <td>{p.especialidade}</td>
                <td>{p.autorizada ? <Pill tone="green">Autorizada</Pill> : <Pill tone="amber">Pendente: não sai</Pill>}</td>
                <td className="numeric">{usos}</td>
                <td className="numeric">{pct === null ? "sem uso" : `${pct}% (${respostas} de ${usos})`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
