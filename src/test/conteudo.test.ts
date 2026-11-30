/** Testes do post que bombou vira anúncio. Autor: Pedro. */
import { describe, expect, it } from "vitest";
import { FRASE_BLACK, alertasDoTexto, anuncioSugerido, linkAnuncio, pontuacao, rankingSemanal, utmAnuncio, REELS } from "../regras/conteudo";
import { origemDoLead } from "../regras/origem";

describe("Ranking semanal", () => {
  const r = rankingSemanal();
  it("terceiro sem autorização fica fora, mesmo sendo o maior", () => {
    expect(r.fora.map((x) => x.id)).toEqual(["RL-104"]);
    expect(r.ranking.some((x) => x.reel.id === "RL-104")).toBe(false);
    expect(r.ranking.some((x) => x.reel.id === "RL-103")).toBe(true);
  });
  it("só entra a última semana", () => {
    expect(r.ranking.some((x) => x.reel.id === "RL-099")).toBe(false);
  });
  it("ordena por engajamento sobre alcance; quem pula menos sobe", () => {
    for (let i = 1; i < r.ranking.length; i++) expect(r.ranking[i - 1].pontos).toBeGreaterThanOrEqual(r.ranking[i].pontos);
    const base = REELS.find((x) => x.id === "RL-107")!;
    expect(pontuacao({ ...base, pula3s: 5 })).toBeGreaterThan(pontuacao({ ...base, pula3s: 40 }));
  });
  it("top 3 são os três primeiros do ranking", () => {
    expect(r.top3).toHaveLength(3);
    expect(r.top3.map((x) => x.reel.id)).toEqual(r.ranking.slice(0, 3).map((x) => x.reel.id));
  });
});

describe("Alertas do texto", () => {
  it("promessa de renda é sinalizada para sair do anúncio", () => {
    const a = alertasDoTexto("Com o método certo você vai faturar 30 mil por mês no consultório.");
    expect(a.map((x) => x.tipo)).toContain("promessa");
    expect(a[0].texto).toMatch(/tirar do texto do anúncio/);
  });
  it("“comenta X” é sinalizado", () => {
    expect(alertasDoTexto("Comenta NATAL que eu te mando").map((x) => x.tipo)).toEqual(["comenta"]);
    expect(alertasDoTexto("Conta aqui se você já passou por isso.")).toEqual([]);
  });
  it("reel com alerta continua no ranking, marcado", () => {
    const item = rankingSemanal().ranking.find((x) => x.reel.id === "RL-105")!;
    expect(item.alertas.length).toBeGreaterThan(0);
  });
});

describe("Anúncio sugerido", () => {
  const item = rankingSemanal().top3[0];
  const a = anuncioSugerido(item);
  it("copy começa pela frase da Black November e o status começa aguardando aprovação", () => {
    expect(a.copy.startsWith(FRASE_BLACK)).toBe(true);
    expect(a.status).toBe("Aguardando aprovação");
  });
  it("UTM certa no link do formulário, e ela vira Tráfego na origem", () => {
    expect(utmAnuncio(item.reel.id)).toEqual({ utm_source: "meta", utm_medium: "paid", utm_campaign: "post-bombou", utm_content: item.reel.id });
    expect(a.link).toBe(linkAnuncio(item.reel.id));
    expect(a.link).toContain(`utm_source=meta&utm_medium=paid&utm_campaign=post-bombou&utm_content=${item.reel.id}`);
    expect(origemDoLead({ utm: { source: "meta", medium: "paid", campaign: "post-bombou", content: item.reel.id } })?.origem).toBe("Tráfego");
  });
});
