/**
 * Moldura da tela Scripts: cabeçalho, "ver como" (gestor ou SDR) e abas
 * Biblioteca, Cadências e Playbook.
 * Autor: Pedro.
 */
import type { ReactNode } from "react";
import type { Lead } from "../modelo";
import type { Papel, Script } from "../regras/scripts";
import { aprovados } from "../regras/scripts";
import { Biblioteca, USUARIO, type MetricaResumo } from "./Scripts";

export type AbaScripts = "biblioteca" | "cadencias" | "playbook" | "objecoes" | "provas";

export function TelaScripts({
  aba,
  setAba,
  scripts,
  alterar,
  leads,
  perfil,
  setPerfil,
  avisar,
  metricas,
  abrirId,
  cadencias,
  playbook,
  novoBase,
  objecoes,
  provas,
}: {
  aba: AbaScripts;
  setAba: (a: AbaScripts) => void;
  scripts: Script[];
  alterar: (next: Script[], aviso: string) => void;
  leads: Lead[];
  perfil: Papel;
  setPerfil: (p: Papel) => void;
  avisar: (t: string, erro?: boolean) => void;
  metricas?: Map<string, MetricaResumo>;
  abrirId?: string | null;
  cadencias?: ReactNode;
  playbook?: ReactNode;
  novoBase?: { base: Partial<Script>; n: number } | null;
  /** Aba "Biblioteca de objeções" (calls importadas). */
  objecoes?: ReactNode;
  /** Aba "Provas sociais" (reunião de 13/11). */
  provas?: ReactNode;
}) {
  const abas: { id: AbaScripts; nome: string; n?: number; ok: boolean }[] = [
    { id: "biblioteca", nome: "Biblioteca", n: aprovados(scripts).length, ok: true },
    { id: "cadencias", nome: "Cadências", ok: !!cadencias },
    { id: "playbook", nome: "Playbook", ok: !!playbook },
    { id: "objecoes", nome: "Biblioteca de objeções", ok: !!objecoes },
    { id: "provas", nome: "Provas sociais", ok: !!provas },
  ];
  return (
    <div className="sc-page" data-testid="tela-scripts">
      <div className="page-heading">
        <div>
          <h1>Scripts e cadências</h1>
          <p className="muted">
            O que a SDR fala em cada etapa. O gestor valida antes do uso; a conversa mostra se funcionou.
          </p>
        </div>
        <div className="heading-actions">
          <div className="sc-seg" role="radiogroup" aria-label="Ver como">
            <span className="sc-seg-l">Ver como</span>
            {(["gestor", "sdr"] as Papel[]).map((p) => (
              <button key={p} role="radio" aria-checked={perfil === p} className={perfil === p ? "on" : ""} onClick={() => setPerfil(p)}>
                {p === "gestor" ? "Gestor" : `SDR, ${USUARIO.sdr.split(" ")[0]}`}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="tabbar" role="tablist" aria-label="Seções de scripts">
        {abas
          .filter((a) => a.ok)
          .map((a) => (
            <button key={a.id} role="tab" aria-selected={aba === a.id} className={aba === a.id ? "active" : ""} onClick={() => setAba(a.id)}>
              {a.nome}
              {a.n !== undefined && <span className="counter">{a.n}</span>}
            </button>
          ))}
      </div>
      {aba === "biblioteca" && (
        <Biblioteca scripts={scripts} alterar={alterar} leads={leads} perfil={perfil} avisar={avisar} metricas={metricas} abrirId={abrirId} novoBase={novoBase} />
      )}
      {aba === "cadencias" && cadencias}
      {aba === "playbook" && playbook}
      {aba === "objecoes" && objecoes}
      {aba === "provas" && provas}
    </div>
  );
}
