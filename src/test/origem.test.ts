/** Testes da origem automática e dos eventos pro Meta. Autor: Pedro. */
import { describe, expect, it } from "vitest";
import { criarBase } from "../dados";
import { REGUA } from "../config";
import { aplicarEvento } from "../regras/motor";
import { lerCsv, prepararLista } from "../regras/prospeccao";
import {
  ORIGENS_V2,
  REVISAR,
  converterOrigemAntiga,
  eventosMeta,
  origemDoLead,
  porOrigem,
  validarOrigem,
} from "../regras/origem";
import type { Evento, Lead } from "../modelo";

const base = criarBase();

describe("Origem automática: cada caminho da regra", () => {
  it("formulário com UTM de mídia paga vira Tráfego", () => {
    expect(origemDoLead({ utm: { source: "meta_ads", medium: "paid", campaign: "bant" } })).toEqual({ origem: "Tráfego", sub_origem: "bant" });
    expect(origemDoLead({ utm: { source: "google", medium: "cpc" } })?.origem).toBe("Tráfego");
  });
  it("mensagem de anúncio de Direct (ad_id) vira Tráfego", () => {
    expect(origemDoLead({ ad_id: "AD-1" })?.origem).toBe("Tráfego");
  });
  it("comentário em anúncio vira Tráfego; em post ou reel, Instagram orgânico; em live, MDR Talk", () => {
    expect(origemDoLead({ publicacao: { tipo: "anuncio", id: "A1" } })?.origem).toBe("Tráfego");
    expect(origemDoLead({ publicacao: { tipo: "post", id: "P1" } })?.origem).toBe("Instagram orgânico");
    expect(origemDoLead({ publicacao: { tipo: "reel", id: "R1" } })?.origem).toBe("Instagram orgânico");
    expect(origemDoLead({ publicacao: { tipo: "live", id: "L1" } })?.origem).toBe("MDR Talk");
  });
  it("ref=emb_<código> vira Embaixador com o código; ref=bio e ref=story, Instagram orgânico", () => {
    expect(origemDoLead({ ref: "emb_ana" })).toEqual({ origem: "Embaixador", sub_origem: "ana" });
    expect(origemDoLead({ ref: "bio" })?.origem).toBe("Instagram orgânico");
    expect(origemDoLead({ ref: "story" })?.origem).toBe("Instagram orgânico");
  });
  it("sem nada, não há origem; lead sem origem não salva", () => {
    expect(origemDoLead({})).toBeNull();
    expect(origemDoLead({ utm: { source: "instagram", medium: "bio" } })).toBeNull();
    expect(() => validarOrigem("")).toThrow(/Escolha a origem/);
    expect(() => validarOrigem("Inventada")).toThrow(/fora da lista/);
    expect(() => validarOrigem("Tráfego")).not.toThrow();
  });
  it("tráfego nunca vira orgânico: anúncio vence ref e comentário orgânico", () => {
    for (const c of [
      { utm: { medium: "paid" }, ref: "bio" },
      { ad_id: "AD-9", publicacao: { tipo: "post" as const } },
      { utm: { source: "meta_ads" }, ref: "emb_ana" },
      { publicacao: { tipo: "anuncio" as const }, ref: "story" },
    ])
      expect(origemDoLead(c)?.origem).toBe("Tráfego");
  });
});

describe("Origem antiga do seed", () => {
  it("converte para a lista fechada e manda o resto para Revisar origem", () => {
    expect(converterOrigemAntiga("Direct (social seller)")).toEqual({ origem: "Instagram orgânico", sub_origem: "Direct social seller" });
    expect(converterOrigemAntiga("WhatsApp API").origem).toBe("WhatsApp");
    expect(converterOrigemAntiga("Mesa Redonda").origem).toBe("Mesa");
    expect(converterOrigemAntiga("Raio-X")).toEqual({ origem: REVISAR, sub_origem: "Raio-X", origem_revisar: true });
  });
  it("todo lead da base tem origem da lista fechada ou Revisar origem", () => {
    for (const l of base) expect([...ORIGENS_V2, REVISAR], l.id).toContain(l.origem);
    expect(base.filter((l) => l.origem === REVISAR).every((l) => l.origem_revisar)).toBe(true);
  });
  it("leads de Tráfego da base têm UTM ou anúncio", () => {
    for (const l of base.filter((x) => x.origem === "Tráfego")) expect(l.utm || l.ad_id, l.id).toBeTruthy();
  });
  it("na importação, a SDR escolhe a origem da lista; sem origem não importa", () => {
    const csv = "nome,whatsapp\nMarina Solaterra,+55 83 90000-0101";
    expect(() => prepararLista(lerCsv(csv), { nomeLista: "Feira", sdr: "sdr-1", existentes: base })).toThrow(/origem da lista/);
    const r = prepararLista(lerCsv(csv), { nomeLista: "Feira", sdr: "sdr-1", existentes: base, origem: "Evento" });
    expect(r.seeds[0].origem).toBe("Evento");
    expect(r.seeds[0].sub_origem).toBe("Feira");
  });
});

describe("Eventos pro Meta", () => {
  const ev = eventosMeta(base);
  it("só lead de Tráfego gera evento", () => {
    expect(ev.length).toBeGreaterThan(0);
    for (const e of ev) expect(base.find((l) => l.id === e.lead_id)!.origem).toBe("Tráfego");
  });
  it("um evento por tipo e lead, nunca duplica", () => {
    const ids = ev.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(eventosMeta([...base, ...base]).length).toBe(ev.length);
  });
  it("venda leva o valor; todos ficam prontos pra enviar (simulação)", () => {
    for (const e of ev) {
      expect(e.status).toBe("pronto pra enviar (simulação)");
      if (e.tipo === "Venda") expect(e.valor).toBeGreaterThan(0);
      else expect(e.valor).toBeUndefined();
    }
  });
  it("lead orgânico que agenda não gera evento; de Tráfego, gera Call marcada", () => {
    const sdr = { id: "sdr-1", nome: "Lia Venturi", papel: "sdr" as const };
    const agendar = (l: Lead): Lead =>
      aplicarEvento(l, {
        id: `t-${l.id}-agenda`,
        lead_id: l.id,
        tipo: "agenda",
        em: REGUA.agora,
        canal: "agenda",
        direcao: "interno",
        autor: sdr,
        texto: "Call criada.",
        payload: { call_id: `c-${l.id}`, inicio: "2026-11-14T10:00:00-03:00", decisor_confirmado: true, retomada_manual: false },
      } as Evento);
    const organico = base.find((l) => l.origem === "Instagram orgânico" && !l.calls.length && !l.nao_contatar && ["novo", "contatado", "respondido", "qualificacao"].includes(l.etapa))!;
    expect(eventosMeta([agendar(organico)])).toEqual([]);
    const trafego = { ...organico, origem: "Tráfego", utm: { medium: "paid" } };
    expect(eventosMeta([agendar(trafego)]).map((e) => e.tipo)).toContain("Call marcada");
  });
  it("Painel por origem soma os leads da base", () => {
    expect(porOrigem(base).reduce((n, o) => n + o.leads, 0)).toBe(base.length);
  });
});
