/**
 * Fumaça das telas novas sem navegador: cada uma renderiza no servidor sem
 * erro e mostra o essencial. Complementa os roteiros de interface em scripts/.
 * Autor: Pedro.
 */
import { describe, expect, it } from "vitest";
import { createElement as h } from "react";
import { renderToString } from "react-dom/server";
import { criarBase } from "../dados";
import scriptsJson from "../dados/scripts.json";
import { cadenciasIniciais } from "../regras/cadencias";
import { playbookInicial } from "../regras/playbook";
import { filtrosIniciais } from "../regras/metricas";
import type { Script } from "../regras/scripts";

(globalThis as any).window ??= {
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  addEventListener() {},
  removeEventListener() {},
};
const { Biblioteca } = await import("../components/Scripts");
const { Cadencias } = await import("../components/Cadencias");
const { Playbook } = await import("../components/Playbook");
const { Prospeccao } = await import("../components/Prospeccao");
const { Painel } = await import("../components/Painel");
const { Conversas } = await import("../components/Conversas");

const leads = criarBase();
const scripts = scriptsJson as Script[];
const noop = () => {};
const acoes: any = new Proxy({}, { get: (_, k) => (k === "tema" ? "light" : k === "podeDesfazer" ? () => false : noop) });

describe("Telas novas renderizam", () => {
  it("biblioteca mostra os cards e a cobertura", () => {
    const html = renderToString(h(Biblioteca, { scripts, alterar: noop, leads, perfil: "gestor", avisar: noop }));
    expect(html).toContain('data-testid="script-s-abertura-whatsapp"');
    expect(html).toContain("Cobertura");
    expect(html).toContain("scripts esperam");
  });
  it("cadências mostram as etapas com alça de arraste", () => {
    const html = renderToString(h(Cadencias, { cadencias: cadenciasIniciais(), alterar: noop, atualizar: noop, scripts, perfil: "gestor", leads }));
    expect((html.match(/data-testid="etapa-cadencia"/g) || []).length).toBe(8);
    expect(html).toContain("Alt e setas");
  });
  it("playbook na visão da SDR não tem botão de editar", () => {
    const html = renderToString(h(Playbook, { playbook: playbookInicial(), alterar: noop, scripts, perfil: "sdr", criarScript: noop, abrirScript: noop }));
    expect(html).toContain("Modo treino");
    expect(html).not.toContain("Editar Novo");
  });
  it("prospecção mostra a fila, o contador e o aviso de simulação", () => {
    const html = renderToString(h(Prospeccao, { leads, scripts, cadencias: cadenciasIniciais(), acoes, avisar: noop }));
    expect(html).toContain('data-testid="feito-hoje"');
    expect((html.match(/data-testid="fila-/g) || []).length).toBeGreaterThan(0);
    expect(html).toContain("Aqui é simulação");
  });
  it("painel traz o relatório de scripts com amostra pequena", () => {
    const html = renderToString(h(Painel, { leads, filtros: filtrosIniciais, setFiltros: noop, scripts, abaInicial: "equipe" }));
    expect(html).toContain('data-testid="relatorio-scripts"');
    expect(html).toContain("amostra pequena");
    expect(html).toContain("Indicativo, não conclusivo.");
  });
  it("conversa mostra script da etapa, playbook e leitura do roteiro; não contatar esconde scripts", () => {
    const luan = renderToString(h(Conversas, { leads, selected: "L-0012", setSelected: noop, acoes, scripts, playbook: playbookInicial() }));
    expect(luan).toContain('data-testid="script-da-etapa"');
    expect(luan).toContain('data-testid="playbook-etapa"');
    expect(luan).toContain('data-testid="aderencia"');
    expect(luan).toContain("Scripts aprovados (S)");
    const parou = renderToString(h(Conversas, { leads, selected: "L-0008", setSelected: noop, acoes, scripts }));
    expect(parou).not.toContain('data-testid="script-da-etapa"');
    expect(parou).not.toContain("Scripts aprovados (S)");
  });
});
