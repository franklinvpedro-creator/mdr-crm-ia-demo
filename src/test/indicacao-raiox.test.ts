/** Testes da indicação com código e do Raio-X automático. Autor: Pedro. */
import { describe, expect, it } from "vitest";
import { createElement as h } from "react";
import { renderToString } from "react-dom/server";
import { criarBase } from "../dados";
import { avisoLinguagem } from "../regras/scripts";
import { origemDoLead } from "../regras/origem";
import { EMBAIXADORES, codigoDoLead, gerarCodigo, linksDoEmbaixador, rankingEmbaixadores } from "../regras/indicacao";
import { PERFIS_RAIOX, diagnosticar } from "../regras/raiox";
import { Indicacoes } from "../components/Indicacoes";
import { RaioXPerfil } from "../components/RaioXPerfil";

const base = criarBase();

describe("Indicação com código", () => {
  it("gera código curto a partir do nome, sem repetir", () => {
    expect(gerarCodigo("Dra. Marta Calderon")).toBe("marta");
    expect(gerarCodigo("Dra. Ana Souza")).toBe("ana2");
    expect(gerarCodigo("Dr. Ícaro Lins", ["icaro"])).toBe("icaro2");
  });
  it("links ig.me e do formulário levam ref=emb_<código>, que vira origem Embaixador", () => {
    const l = linksDoEmbaixador("ana");
    expect(l.igme).toBe("https://ig.me/m/mdr.exemplo?ref=emb_ana");
    expect(l.formulario).toMatch(/\?ref=emb_ana$/);
    expect(origemDoLead({ ref: "emb_ana" })).toEqual({ origem: "Embaixador", sub_origem: "ana" });
  });
  it("ranking conta leads, calls e vendas por código; indicação sem código fica à parte", () => {
    const r = rankingEmbaixadores(base);
    const ana = r.find((x) => x.codigo === "ana")!;
    expect(ana.leads).toBe(base.filter((l) => codigoDoLead(l) === "ana").length);
    expect(ana.leads).toBeGreaterThan(0);
    expect(r.at(-1)!.codigo).toBe("sem código");
    const total = r.reduce((n, x) => n + x.leads, 0);
    expect(total).toBe(base.filter((l) => l.origem === "Embaixador").length);
    expect(r.length).toBe(EMBAIXADORES.length + 1);
  });
  it("só lead de origem Embaixador tem código", () => {
    for (const l of base.filter((x) => x.origem !== "Embaixador")) expect(codigoDoLead(l)).toBeNull();
  });
});

describe("Raio-X automático", () => {
  it("perfil com pouca constância, bio vaga e sem link recebe essas oportunidades", () => {
    const d = diagnosticar(PERFIS_RAIOX[0]);
    expect(d.oportunidades.map((o) => o.tema)).toEqual(expect.arrayContaining(["Constância", "Bio", "Link", "Conteúdo", "Cuidado"]));
  });
  it("perfil bem montado tem pontos fortes", () => {
    const d = diagnosticar(PERFIS_RAIOX[1]);
    expect(d.fortes.map((o) => o.tema)).toEqual(expect.arrayContaining(["Constância", "Bio", "Link", "Conteúdo", "Destaques"]));
  });
  it("Helena recebe um ponto forte baseado nos 820 seguidores existentes", () => {
    const helena = PERFIS_RAIOX.find((p) => p.instagram === "dra.helena.rosmar")!;
    expect(diagnosticar(helena).fortes).toEqual([{ tema: "Público", texto: "820 pessoas já acompanham seu perfil." }]);
  });
  it("fallback usa temas ou bio, sem inventar público nem elogiar conteúdo sensível", () => {
    const p = { ...PERFIS_RAIOX[0], seguidores: 0 };
    expect(diagnosticar(p).fortes[0].texto).toBe("Você já fala de procedimentos.");
    expect(diagnosticar({ ...p, temas: ["antes e depois"] }).fortes[0].tema).toBe("Bio");
    expect(diagnosticar({ ...p, temas: [], bio: "" }).fortes[0].texto).toBe("Seu perfil está cadastrado para análise.");
  });
  it("linguagem de coaching: sem nota, sem promessa, com CTA para o formulário com ref=raiox", () => {
    for (const p of PERFIS_RAIOX) {
      const d = diagnosticar(p);
      expect(d).not.toHaveProperty("nota");
      for (const t of [...d.fortes, ...d.oportunidades].map((i) => i.texto).concat(d.cta.texto)) expect(avisoLinguagem(t), t).toEqual([]);
      expect(d.cta.link).toMatch(/\?ref=raiox$/);
    }
    expect(origemDoLead({ ref: "raiox" })).toEqual({ origem: "Instagram orgânico", sub_origem: "Raio-X" });
    expect(origemDoLead({ ref: "raiox", utm: { medium: "paid" } })?.origem).toBe("Tráfego");
  });
});

describe("Telas da fase 9 renderizam", () => {
  it("Indicações e Raio-X", () => {
    expect(renderToString(h(Indicacoes, { leads: base, avisar: () => {} }))).toContain('data-testid="embaixador-ana"');
    expect(renderToString(h(RaioXPerfil))).toContain('data-testid="raiox-cta"');
  });
});
