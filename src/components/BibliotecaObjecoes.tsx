/**
 * Aba "Biblioteca de objeções" em Scripts: importa a transcrição de uma call
 * (.txt) com o resultado, detecta as 12 objeções por palavra-chave e monta a
 * biblioteca com resposta recomendada e prevenção. A transcrição fica só na
 * memória desta sessão; nada é enviado.
 * Autor: Pedro.
 */
import { useState } from "react";
import { FileUp, Upload } from "lucide-react";
import * as O from "../regras/objecoes-calls";
import { Pill } from "./ui";
import { lerArquivo } from "./area";
export function BibliotecaObjecoes({ avisar, calls, setCalls }: {
  avisar: (t: string, erro?: boolean) => void;
  calls: O.CallAnalisada[];
  setCalls: (calls: O.CallAnalisada[]) => void;
}) {
  const [texto, setTexto] = useState("");
  const [nome, setNome] = useState("");
  const [resultado, setResultado] = useState<O.ResultadoCall>("Perdida");
  const lib = O.bibliotecaDeObjecoes(calls);
  const importar = () => {
    if (!texto.trim()) return avisar("Escolha o arquivo .txt da transcrição.", true);
    if (O.callJaImportada(calls, texto)) return avisar("Essa call já está na biblioteca. Não contei de novo.");
    const c = O.analisarCall(`imp-${calls.length + 1}`, nome.trim() || `Call importada ${calls.length + 1}`, texto, resultado);
    setCalls([...calls, c]);
    setTexto("");
    setNome("");
    avisar(
      c.achados.length
        ? `Call importada: ${c.achados.length} ${c.achados.length === 1 ? "objeção encontrada" : "objeções encontradas"}. Fica só nesta sessão.`
        : "Call importada sem objeção reconhecida. Fica só nesta sessão.",
    );
  };
  return (
    <div className="au-objecoes" data-testid="aba-biblioteca-objecoes">
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Importar call</h2>
            <p>Transcrição em .txt (falas do lead marcadas com “Lead:”) e o resultado da call. Fica só na memória desta sessão.</p>
          </div>
          <Pill>{calls.length} calls</Pill>
        </div>
        <div className="form-grid">
          <label className="sc-file pp-file">
            <FileUp size={18} />
            <span>
              <b>Escolher .txt</b>
              <small>{texto ? `${texto.length} caracteres lidos` : "Nada é enviado"}</small>
            </span>
            <input
              type="file"
              accept=".txt,text/plain"
              data-testid="arquivo-call"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                setNome(f.name.replace(/\.txt$/i, ""));
                setTexto(await lerArquivo(f));
              }}
            />
          </label>
          <label>
            Nome da call
            <input className="input" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Call de terça, pediatria" />
          </label>
          <label>
            Resultado
            <select className="input" value={resultado} onChange={(e) => setResultado(e.target.value as O.ResultadoCall)}>
              {O.RESULTADOS_CALL.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </label>
          <div className="au-rodape">
            <button className="btn primary" onClick={importar} disabled={!texto.trim()}>
              <Upload size={15} /> Importar call
            </button>
          </div>
        </div>
      </section>
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Biblioteca de objeções</h2>
            <p>Em quantas calls cada objeção apareceu, o que aconteceu, a resposta recomendada e como a SDR previne antes da call.</p>
          </div>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Objeção</th>
                <th className="au-num">Calls</th>
                <th>Resultados</th>
                <th>Frase de exemplo</th>
                <th>Resposta recomendada</th>
                <th>Como a SDR previne</th>
              </tr>
            </thead>
            <tbody>
              {lib.map((o) => (
                <tr key={o.id} data-testid={`objecao-call-${o.id}`}>
                  <td>
                    <b>{o.titulo}</b>
                  </td>
                  <td className="numeric">{o.calls}</td>
                  <td>
                    {o.calls ? (
                      <span className="au-lembretes">
                        {O.RESULTADOS_CALL.filter((r) => o.resultados[r]).map((r) => (
                          <Pill key={r} tone={r === "Fechada" || r === "Com sinal" ? "green" : r === "Perdida" ? "red" : "amber"}>
                            {r} {o.resultados[r]}
                          </Pill>
                        ))}
                      </span>
                    ) : (
                      <span className="muted small">Ainda não apareceu</span>
                    )}
                  </td>
                  <td className="au-texto">{o.exemplo ? `“${o.exemplo}”` : ""}</td>
                  <td className="au-texto">{o.resposta}</td>
                  <td className="au-texto">
                    {o.prevencao}
                    {o.perguntas.map((p) => (
                      <small key={p}>Pergunta: {p}</small>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
