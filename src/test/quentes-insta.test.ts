/** Testes dos Quentes do Insta. Autor: Pedro. */
import { describe, expect, it } from "vitest";
import { criarBase } from "../dados";
import { sinaisQuente } from "../regras/prospeccao";
import { INSTAGRAM } from "../regras/instagram";
import { PONTOS_INSTA, pontosInstagram, quandoRelativo, quentesDoInsta, sinaisInstagram } from "../regras/quentes-insta";

const base = criarBase();
const pegar = (id: string) => base.find((l) => l.id === id)!;

describe("Quentes do Insta", () => {
  it("soma os pontos por tipo de sinal, um por tipo", () => {
    const kiara = pegar("L-0011"); // respondeu story e mandou DM hoje
    const s = sinaisInstagram(kiara);
    expect(s.map((x) => x.tipo).sort()).toEqual(["dm", "story"]);
    expect(pontosInstagram(kiara)).toBe(PONTOS_INSTA.dm + PONTOS_INSTA.story);
  });
  it("comentário na live vale mais e o motivo diz quando", () => {
    const mirela = pegar("L-0016"); // comentou na live de hoje
    const s = sinaisInstagram(mirela)[0];
    expect(s.tipo).toBe("live");
    expect(s.motivo).toBe("comentou na live hoje");
    expect(quandoRelativo("2026-11-11T20:31:00-03:00")).toBe("ontem");
  });
  it("só conta os últimos 7 dias", () => {
    const breno = pegar("L-0002"); // respondeu story em outubro
    expect(sinaisInstagram(breno)).toEqual([]);
  });
  it("@ sem lead não entra na lista", () => {
    const arrobas = new Set(quentesDoInsta(base).map((q) => q.lead.instagram));
    expect(arrobas.has("perfil.sem.cadastro")).toBe(false);
    expect(arrobas.has("hugo.serratto")).toBe(false);
    for (const q of quentesDoInsta(base)) expect(q.lead.instagram).toBeTruthy();
  });
  it("não contatar fica fora", () => {
    const comArroba = base.find((l) => l.instagram && pontosInstagram(l) > 0)!;
    const parou = { ...comArroba, nao_contatar: true };
    expect(sinaisInstagram(parou)).toEqual([]);
    expect(quentesDoInsta([parou])).toEqual([]);
  });
  it("lista ordenada do mais quente para o menos", () => {
    const q = quentesDoInsta(base);
    expect(q.length).toBeGreaterThan(2);
    for (let i = 1; i < q.length; i++) expect(q[i - 1].pontos).toBeGreaterThanOrEqual(q[i].pontos);
  });
  it("o motivo do Instagram entra nos sinais de compra do lead", () => {
    const kiara = pegar("L-0011");
    expect(sinaisQuente(kiara).some((s) => s.startsWith("Instagram: "))).toBe(true);
  });
  it("os dados de interação são fictícios e ligados por @", () => {
    expect(INSTAGRAM.interacoes.every((i) => /^[a-z0-9._]+$/.test(i.instagram))).toBe(true);
  });
});
