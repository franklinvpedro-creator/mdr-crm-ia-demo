/**
 * Tela Conteúdo: ranking semanal dos reels e o anúncio sugerido para os três
 * primeiros. A copy é editável; aprovar só marca "sobe pausado". Nada é
 * publicado: em produção, o anúncio sobe pausado pela API de Marketing do Meta.
 * Autor: Pedro.
 */
import { useState } from "react";
import { AlertCircle, Check } from "lucide-react";
import * as C from "../regras/conteudo";
import { Pill, data } from "./ui";

const pct = (n: number) => `${(n * 100).toFixed(1).replace(".", ",")}%`;
const mil = (n: number) => n.toLocaleString("pt-BR");

export function Conteudo({ avisar }: { avisar: (t: string, erro?: boolean) => void }) {
  const { ranking, fora, top3 } = C.rankingSemanal();
  const [anuncios, setAnuncios] = useState(() => top3.map(C.anuncioSugerido));
  const mudar = (i: number, a: Partial<C.AnuncioSugerido>) => setAnuncios((xs) => xs.map((x, k) => (k === i ? { ...x, ...a } : x)));
  return (
    <div data-testid="tela-conteudo">
      <div className="page-heading">
        <div>
          <h1>Conteúdo</h1>
          <p className="muted">O reel que mais engajou na semana vira sugestão de anúncio, com o mesmo vídeo. Nada é publicado daqui.</p>
        </div>
      </div>
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Ranking da semana</h2>
            <p>Salvos, compartilhamentos e comentários sobre o alcance. Quem pula menos nos 3 primeiros segundos sobe.</p>
          </div>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th className="au-num">#</th>
                <th>Reel</th>
                <th className="au-num">Alcance</th>
                <th className="au-num">Engajamento</th>
                <th className="au-num">Pula em 3 s</th>
                <th>Atenção</th>
              </tr>
            </thead>
            <tbody>
              {ranking.map((r, i) => (
                <tr key={r.reel.id} data-testid={`reel-${r.reel.id}`}>
                  <td className="numeric">{i + 1}</td>
                  <td>
                    <b>{r.reel.titulo}</b>
                    <small>
                      {data(r.reel.publicado_em)}
                      {r.reel.terceiro ? ", com convidado (autorizado)" : ""}
                    </small>
                  </td>
                  <td className="numeric">{mil(r.reel.alcance)}</td>
                  <td className="numeric">{pct((r.reel.salvos + r.reel.compartilhamentos + r.reel.comentarios) / r.reel.alcance)}</td>
                  <td className="numeric">{r.reel.pula3s}%</td>
                  <td>
                    {r.alertas.length ? (
                      r.alertas.map((a) => (
                        <Pill key={a.tipo} tone="amber">
                          {a.texto}
                        </Pill>
                      ))
                    ) : (
                      <span className="muted small">Pode ir pro anúncio</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {fora.length > 0 && (
          <p className="au-aviso">
            <AlertCircle size={15} /> Fora do ranking: {fora.map((r) => `“${r.titulo}”`).join(", ")}. Vídeo de terceiro sem autorização não vira anúncio.
          </p>
        )}
      </section>
      <h2 className="au-h">Anúncios sugeridos</h2>
      <div className="au-anuncios">
        {anuncios.map((a, i) => (
          <section key={a.reel.id} className="panel au-anuncio" data-testid={`anuncio-${a.reel.id}`}>
            <div className="panel-head">
              <div>
                <h3>{a.reel.titulo}</h3>
                <p>Mesmo vídeo do reel {a.reel.id}.</p>
              </div>
              <Pill tone={a.status === "Aguardando aprovação" ? "amber" : "green"}>{a.status}</Pill>
            </div>
            {a.alertas.map((x) => (
              <p key={x.tipo} className="au-alerta" role="note">
                <AlertCircle size={14} /> {x.texto}. Trecho: “{x.trecho}”
              </p>
            ))}
            <label className="au-copy">
              Copy do anúncio
              <textarea className="input" value={a.copy} onChange={(e) => mudar(i, { copy: e.target.value })} disabled={a.status !== "Aguardando aprovação"} />
            </label>
            <p className="au-link">
              Botão “Quero entender” para o formulário:
              <code>{a.link}</code>
            </p>
            {a.status === "Aguardando aprovação" ? (
              <button
                className="btn primary"
                onClick={() => {
                  mudar(i, { status: "Aprovado: sobe pausado" });
                  avisar("Anúncio aprovado. Na versão real, ele sobe pausado no gerenciador. Nada foi publicado.");
                }}
              >
                <Check size={15} /> Aprovar
              </button>
            ) : (
              <button className="btn" onClick={() => mudar(i, { status: "Aguardando aprovação" })}>
                Voltar para aprovação
              </button>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
