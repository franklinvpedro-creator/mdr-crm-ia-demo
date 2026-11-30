/**
 * Tela Instagram: comentários com palavra-chave viram DM de texto fixo.
 * Mostra o que está pronto, o que foi recusado e por quê, e quem virou lead.
 * Nada é enviado: em produção, a resposta privada sai pela API do Instagram.
 * Autor: Pedro.
 */
import { useMemo, useState } from "react";
import { AlertCircle, Send } from "lucide-react";
import type { Lead, SeedLead } from "../modelo";
import { REGUA } from "../config";
import * as IG from "../regras/instagram";
import { Pill, data } from "./ui";
import { RaioXPerfil } from "./RaioXPerfil";

const TIPO_PUB: Record<string, string> = { post: "Post", reel: "Reel", anuncio: "Anúncio", live: "Live" };
const nomeDoArroba = (a: string) =>
  a
    .split(/[._]/)
    .filter((p) => p.length > 2 && !/^(med|derm|ped|mfc)$/.test(p))
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(" ") || a;

export function Instagram({ leads, criarLead }: { leads: Lead[]; criarLead: (s: SeedLead, aviso: string) => void }) {
  const [palavra, setPalavra] = useState("todas");
  const [pub, setPub] = useState("todas");
  const [aberta, setAberta] = useState<string | null>(null);
  const linhas = useMemo(() => IG.processarComentarios(leads), [leads]);
  const visiveis = linhas.filter(
    (l) =>
      (pub === "todas" || l.publicacao.id === pub) &&
      (palavra === "todas" ||
        (palavra === "sem" ? !IG.palavraChave(l.comentario.texto) : IG.palavraChave(l.comentario.texto) === palavra)),
  );
  const conta = {
    total: linhas.length,
    dm: linhas.filter((l) => l.decisao.tipo === "dm").length,
    recusa: linhas.filter((l) => l.decisao.tipo === "recusa").length,
    lead: linhas.filter((l) => l.lead).length,
  };
  return (
    <div data-testid="tela-instagram">
      <div className="page-heading">
        <div>
          <h1>Instagram</h1>
          <p className="muted">
            Comentário com palavra-chave vira DM com texto fixo e o link do formulário. Sem IA respondendo no Direct.
          </p>
        </div>
      </div>
      <div className="summary-line">
        <div>
          <strong>{conta.total}</strong>
          <span>comentários</span>
        </div>
        <div>
          <strong>{conta.dm}</strong>
          <span>DMs prontas (simulação)</span>
        </div>
        <div>
          <strong>{conta.recusa}</strong>
          <span>sem DM, com o motivo</span>
        </div>
        <div>
          <strong>{conta.lead}</strong>
          <span>já são leads</span>
        </div>
      </div>
      <p className="au-aviso">
        <AlertCircle size={15} /> Regras do Instagram: uma resposta privada por comentário, em até 7 dias. Em live, só durante a transmissão.
        Nada sai daqui.
      </p>
      <div className="toolbar">
        <label>
          Palavra-chave
          <select aria-label="Filtrar palavra-chave" value={palavra} onChange={(e) => setPalavra(e.target.value)}>
            <option value="todas">Todas</option>
            {IG.PALAVRAS.map((p) => (
              <option key={p}>{p}</option>
            ))}
            <option value="sem">Sem palavra-chave</option>
          </select>
        </label>
        <label>
          Publicação
          <select aria-label="Filtrar publicação" value={pub} onChange={(e) => setPub(e.target.value)}>
            <option value="todas">Todas</option>
            {IG.INSTAGRAM.publicacoes.map((p) => (
              <option key={p.id} value={p.id}>
                {TIPO_PUB[p.tipo]}: {p.titulo}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="panel">
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Publicação</th>
                <th>Quem comentou</th>
                <th>Comentário</th>
                <th>Quando</th>
                <th>Situação</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {visiveis.map((l) => {
                const d = l.decisao;
                return (
                  <tr key={l.comentario.id} data-testid={`comentario-${l.comentario.id}`}>
                    <td>
                      <b>{TIPO_PUB[l.publicacao.tipo]}</b>
                      <small>{l.publicacao.titulo}</small>
                    </td>
                    <td>@{l.comentario.instagram}</td>
                    <td>“{l.comentario.texto}”</td>
                    <td>{data(l.comentario.em)}</td>
                    <td>
                      <span className="au-lembretes">
                        {d.tipo === "dm" ? <Pill tone="green">DM pronta ({d.palavra})</Pill> : <Pill tone="amber">Sem DM: {d.motivo}</Pill>}
                        {l.lead && <Pill>Já é lead: {l.lead.origem}</Pill>}
                      </span>
                    </td>
                    <td className="au-acoes">
                      {d.tipo === "dm" && (
                        <button className="text-button" onClick={() => setAberta(aberta === l.comentario.id ? null : l.comentario.id)}>
                          {aberta === l.comentario.id ? "Esconder DM" : "Ver DM"}
                        </button>
                      )}
                      {d.tipo === "dm" && !l.lead && (
                        <button
                          className="btn"
                          onClick={() =>
                            criarLead(
                              IG.leadDoFormulario(l, {
                                nome: nomeDoArroba(l.comentario.instagram),
                                telefone: `+55 00 90000-9${l.comentario.id.replace(/\D/g, "").padStart(3, "0")}`,
                                especialidade: "Não informada",
                                cidade: "Não informada",
                                sdr_id: Number(l.comentario.id.replace(/\D/g, "")) % 2 ? "sdr-1" : "sdr-2",
                              }),
                              `@${l.comentario.instagram} preencheu o formulário (simulação) e virou lead.`,
                            )
                          }
                        >
                          <Send size={14} /> Simular formulário
                        </button>
                      )}
                      {aberta === l.comentario.id && d.tipo === "dm" && <p className="au-dm">{d.texto}</p>}
                    </td>
                  </tr>
                );
              })}
              {!visiveis.length && (
                <tr>
                  <td colSpan={6}>Nenhum comentário com esses filtros.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="live-note">Relógio da demonstração: {data(REGUA.agora)}. Comentários e perfis são fictícios.</p>
      </div>
      <RaioXPerfil />
    </div>
  );
}
