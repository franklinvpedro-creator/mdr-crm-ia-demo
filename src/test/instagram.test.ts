/** Testes do comentário que vira DM e dos sinais do Instagram. Autor: Pedro. */
import { describe, expect, it } from "vitest";
import { criarBase } from "../dados";
import { avisoLinguagem } from "../regras/scripts";
import {
  INSTAGRAM,
  decidirDm,
  leadDoFormulario,
  palavraChave,
  processarComentarios,
  type Comentario,
  type Pub,
} from "../regras/instagram";

const base = criarBase();
const post: Pub = { id: "P-X", tipo: "post", titulo: "Teste", em: "2026-11-10T08:00:00-03:00" };
const c = (texto: string, em = "2026-11-11T08:00:00-03:00", extra: Partial<Comentario> = {}): Comentario => ({
  id: "C-X",
  publicacao_id: "P-X",
  instagram: "teste.ficticio",
  texto,
  em,
  ...extra,
});
const AGORA = "2026-11-12T18:30:00-03:00";

describe("Comentário vira DM, sem IA", () => {
  it("palavra-chave gera DM com texto fixo e link com ref", () => {
    const d = decidirDm(c("RAIOX"), post, AGORA);
    expect(d.tipo).toBe("dm");
    if (d.tipo !== "dm") return;
    expect(d.palavra).toBe("RAIOX");
    expect(d.ref).toBe("ig_p-x_raiox");
    expect(d.texto).toContain(`?ref=${d.ref}`);
  });
  it("reconhece a palavra no meio do texto, com acento ou hífen, mas não dentro de outra palavra", () => {
    expect(palavraChave("quero o raio-x")).toBe("RAIOX");
    expect(palavraChave("Natal!")).toBe("NATAL");
    expect(palavraChave("MDR, quero entender")).toBe("MDR");
    expect(palavraChave("pomdro")).toBeNull();
  });
  it("sem palavra-chave não gera DM", () => {
    expect(decidirDm(c("Muito bom"), post, AGORA)).toEqual({ tipo: "recusa", motivo: "sem palavra-chave" });
  });
  it("respeita os 7 dias contados do comentário", () => {
    expect(decidirDm(c("NATAL", "2026-11-03T15:00:00-03:00"), post, AGORA)).toEqual({ tipo: "recusa", motivo: "fora dos 7 dias" });
    expect(decidirDm(c("NATAL", "2026-11-06T19:00:00-03:00"), post, AGORA).tipo).toBe("dm");
  });
  it("em live, só durante a transmissão", () => {
    const encerrada: Pub = { id: "LV", tipo: "live", titulo: "Live", em: "2026-11-11T20:00:00-03:00", encerrada_em: "2026-11-11T21:30:00-03:00" };
    const aoVivo: Pub = { ...encerrada, encerrada_em: null };
    expect(decidirDm(c("MDR"), encerrada, AGORA)).toEqual({ tipo: "recusa", motivo: "live encerrada" });
    expect(decidirDm(c("MDR"), aoVivo, AGORA).tipo).toBe("dm");
  });
  it("1 DM por comentário e sem repetir para a mesma pessoa na mesma publicação", () => {
    expect(decidirDm(c("MDR", undefined, { dm_enviada: true }), post, AGORA)).toEqual({ tipo: "recusa", motivo: "já recebeu DM" });
    const linhas = processarComentarios(base);
    const hugo = linhas.filter((l) => l.comentario.instagram === "hugo.serratto");
    expect(hugo.map((l) => l.decisao.tipo)).toEqual(["dm", "recusa"]);
    const dms = linhas.filter((l) => l.decisao.tipo === "dm").map((l) => l.comentario.id);
    expect(new Set(dms).size).toBe(dms.length);
  });
  it("os textos fixos não prometem nada nem criam urgência", () => {
    for (const l of processarComentarios(base)) if (l.decisao.tipo === "dm") expect(avisoLinguagem(l.decisao.texto)).toEqual([]);
  });
  it("quem preenche o formulário pelo link vira lead com a origem certa", () => {
    const linhas = processarComentarios(base);
    const form = { nome: "Teste Fictício", telefone: "+55 00 90000-9999", especialidade: "Pediatria", cidade: "Vila", sdr_id: "sdr-1" };
    const doAnuncio = linhas.find((l) => l.publicacao.tipo === "anuncio" && l.decisao.tipo === "dm")!;
    expect(leadDoFormulario(doAnuncio, form).origem).toBe("Tráfego");
    expect(leadDoFormulario(doAnuncio, form).ad_id).toBe("AD-2026-1108");
    const doPost = linhas.find((l) => l.publicacao.tipo === "post" && l.decisao.tipo === "dm")!;
    expect(leadDoFormulario(doPost, form).origem).toBe("Instagram orgânico");
    const daLive = linhas.find((l) => l.publicacao.tipo === "live" && l.decisao.tipo === "dm")!;
    expect(leadDoFormulario(daLive, form).origem).toBe("MDR Talk");
    const semDm = linhas.find((l) => l.decisao.tipo === "recusa")!;
    expect(() => leadDoFormulario(semDm, form)).toThrow();
  });
  it("comentário de quem já é lead aparece ligado ao lead pelo @", () => {
    const amelia = processarComentarios(base).find((l) => l.comentario.instagram === "amelia.valeverde.mfc")!;
    expect(amelia.lead?.id).toBe("L-0001");
  });
  it("os dados fictícios cobrem post, reel, anúncio e live", () => {
    expect(new Set(INSTAGRAM.publicacoes.map((p) => p.tipo))).toEqual(new Set(["post", "reel", "anuncio", "live"]));
  });
});
