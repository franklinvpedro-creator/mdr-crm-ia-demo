/** Fumaça das telas das automações, sem navegador. Autor: Pedro. */
import { describe, expect, it } from "vitest";
import { createElement as h } from "react";
import { renderToString } from "react-dom/server";
import { callsIniciais } from "../dados/calls";
import { criarBase } from "../dados";
import scriptsJson from "../dados/scripts.json";
import { cadenciasIniciais } from "../regras/cadencias";
import type { Script } from "../regras/scripts";

(globalThis as any).window ??= {
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  addEventListener() {},
  removeEventListener() {},
};
const { Instagram } = await import("../components/Instagram");
const { Conteudo } = await import("../components/Conteudo");
const { BibliotecaObjecoes } = await import("../components/BibliotecaObjecoes");
const { PainelAquisicao } = await import("../components/PainelAquisicao");
const { AgendaCalls } = await import("../components/AgendaCalls");
const { BaseParada } = await import("../components/BaseParada");
const { Prospeccao } = await import("../components/Prospeccao");
const { Conversas } = await import("../components/Conversas");

const leads = criarBase();
const noop = () => {};
const acoes: any = new Proxy({}, { get: (_, k) => (k === "tema" ? "light" : k === "podeDesfazer" ? () => false : noop) });

describe("Telas das automações renderizam", () => {
  it("Instagram mostra DMs prontas, recusas com motivo e quem já é lead, sem esconder o motivo", () => {
    const html = renderToString(h(Instagram, { leads, criarLead: noop }));
    expect(html).toContain("DM pronta");
    expect(html).toContain("fora dos 7 dias");
    expect(html).toContain("live encerrada");
    expect(html).toContain("Já é lead");
  });
  it("Conteúdo mostra o ranking, o reel fora por falta de autorização e três anúncios", () => {
    const html = renderToString(h(Conteudo, { avisar: noop }));
    expect(html).toContain("Vídeo de terceiro sem autorização");
    expect((html.match(/data-testid="anuncio-/g) || []).length).toBe(3);
    expect(html).toContain("utm_campaign=post-bombou");
  });
  it("Biblioteca de objeções lista as 12", () => {
    const html = renderToString(h(BibliotecaObjecoes, { avisar: noop, calls: callsIniciais(), setCalls: noop }));
    expect((html.match(/data-testid="objecao-call-/g) || []).length).toBe(12);
  });
  it("Painel mostra origem, alerta de 5 minutos e eventos pro Meta", () => {
    const html = renderToString(h(PainelAquisicao, { leads }));
    expect(html).toContain('data-testid="alertas-5min"');
    expect(html).toContain("Caetano Rivalta");
    expect(html).toContain('data-testid="eventos-meta"');
    expect(html).toContain("Revisar origem");
  });
  it("Agenda e base parada renderizam com lembretes, reagendar e disparo", () => {
    expect(renderToString(h(AgendaCalls, { leads, reagendar: noop }))).toContain("Reagendar para");
    const base = renderToString(h(BaseParada, { leads, abrirComTexto: noop, avisar: noop }));
    expect(base).toContain("Clicou no e-mail");
    expect(base).toContain("(simulação)");
  });
  it("Prospecção traz Quentes do Insta e o lead novo esperando no topo", () => {
    const html = renderToString(h(Prospeccao, { leads, scripts: scriptsJson as Script[], cadencias: cadenciasIniciais(), acoes, avisar: noop, abrir: noop }));
    expect(html).toContain('data-testid="quentes-insta"');
    expect(html).toContain('data-testid="espera-novo"');
  });
  it("Conversa de quem avisou que não vai poder mostra Reagendar; lead novo traz o rascunho", () => {
    const silvia = renderToString(h(Conversas, { leads, selected: "L-0046", setSelected: noop, acoes, scripts: scriptsJson as Script[] }));
    expect(silvia).toContain('data-testid="sugestao-reagendar"');
    const barbara = renderToString(h(Conversas, { leads, selected: "L-0061", setSelected: noop, acoes, scripts: scriptsJson as Script[] }));
    expect(barbara).toContain("E aí, Bárbara, beleza?");
  });
});
