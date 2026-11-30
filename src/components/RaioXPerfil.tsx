/**
 * Raio-X automático do perfil, na tela Instagram: diagnóstico por regra de
 * perfis fictícios, com pontos fortes, oportunidades e o convite para o
 * formulário (ref=raiox). Sem nota e sem promessa.
 * Autor: Pedro.
 */
import { useState } from "react";
import { Check, CircleDashed } from "lucide-react";
import * as RX from "../regras/raiox";

export function RaioXPerfil() {
  const [sel, setSel] = useState(RX.PERFIS_RAIOX[0].instagram);
  const p = RX.PERFIS_RAIOX.find((x) => x.instagram === sel)!;
  const d = RX.diagnosticar(p);
  return (
    <section className="panel au-h" aria-label="Raio-X do perfil" data-testid="raiox">
      <div className="panel-head">
        <div>
          <h2>Raio-X do perfil</h2>
          <p>Diagnóstico por regra. Na versão real, os dados vêm do perfil público e a IA escreve o texto, com a mesma trava de linguagem.</p>
        </div>
        <select className="input" aria-label="Perfil" value={sel} onChange={(e) => setSel(e.target.value)}>
          {RX.PERFIS_RAIOX.map((x) => (
            <option key={x.instagram} value={x.instagram}>
              @{x.instagram}
            </option>
          ))}
        </select>
      </div>
      <p className="au-aviso">
        {p.nome}, {p.especialidade.toLowerCase()} em {p.cidade}. {p.seguidores.toLocaleString("pt-BR")} seguidores, {p.posts_semana} posts por semana. Bio: “{p.bio}”
      </p>
      <div className="au-raiox">
        <div>
          <h3>Pontos fortes</h3>
          <ul className="au-lista">
            {d.fortes.map((i) => (
              <li key={i.tema}>
                <Check size={15} />
                <span>
                  <b>{i.tema}</b>
                  <small>{i.texto}</small>
                </span>
              </li>
            ))}
            {!d.fortes.length && <li>Ainda sem pontos fortes marcados.</li>}
          </ul>
        </div>
        <div>
          <h3>Oportunidades</h3>
          <ul className="au-lista">
            {d.oportunidades.map((i) => (
              <li key={i.tema}>
                <CircleDashed size={15} />
                <span>
                  <b>{i.tema}</b>
                  <small>{i.texto}</small>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <p className="au-dm" data-testid="raiox-cta">
        {d.cta.texto} <code>{d.cta.link}</code>
      </p>
    </section>
  );
}
