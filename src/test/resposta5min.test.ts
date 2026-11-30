/** Testes do lead respondido em 5 minutos. Autor: Pedro. */
import { describe, expect, it } from "vitest";
import { criarBase } from "../dados";
import { REGUA } from "../config";
import { aplicarEvento } from "../regras/motor";
import { respostas } from "../regras/inbox";
import { filaDoDia } from "../regras/prospeccao";
import { avisoLinguagem, type Script } from "../regras/scripts";
import scriptsJson from "../dados/scripts.json";
import { alertasSemResposta, rascunhoPrimeiroContato, tempoEspera } from "../regras/resposta5min";
import type { Evento, Lead } from "../modelo";

const base = criarBase();
const pegar = (id: string) => base.find((l) => l.id === id)!;
const barbara = pegar("L-0061"); // 3 min
const caetano = pegar("L-0062"); // 7 min
const mensagemSdr = (l: Lead): Evento => ({
  id: `t-${l.id}-msg`,
  lead_id: l.id,
  tipo: "mensagem",
  em: REGUA.agora,
  canal: "whatsapp",
  direcao: "saida",
  autor: { id: l.sdr_id, nome: "Lia Venturi", papel: "sdr" },
  texto: "E aí, tudo bem?",
});

describe("Rascunho da primeira mensagem", () => {
  it("abre com 'E aí, [nome], beleza?', usa o que o lead escreveu e termina com pergunta", () => {
    const r = rascunhoPrimeiroContato(barbara)!;
    expect(r).toMatch(/^E aí, Bárbara, beleza\?/);
    expect(r).toContain("quatro plantões");
    expect(r).toContain("agenda cheia no consultório");
    expect(r.trim().endsWith("?")).toBe(true);
  });
  it("nunca promete renda, prazo ou resultado nem cria urgência", () => {
    for (const l of base) {
      const r = rascunhoPrimeiroContato(l);
      if (r) expect(avisoLinguagem(r), l.id).toEqual([]);
      if (r) expect(r).not.toMatch(/fatur|garant|R\\$|mil/i);
    }
  });
  it("não contatar não gera rascunho; lead já contatado também não", () => {
    const parou = { ...barbara, nao_contatar: true };
    expect(rascunhoPrimeiroContato(parou)).toBeNull();
    expect(rascunhoPrimeiroContato(aplicarEvento(barbara, mensagemSdr(barbara)))).toBeNull();
  });
  it("aparece como primeira resposta sugerida na Conversa", () => {
    expect(respostas(barbara)[0]).toBe(rascunhoPrimeiroContato(barbara));
  });
});

describe("Alerta do gestor e fila do dia", () => {
  it("lead novo só vira alerta depois de 5 minutos", () => {
    const al = alertasSemResposta(base).map((a) => a.lead.id);
    expect(al).toContain("L-0062");
    expect(al).not.toContain("L-0061");
    const depois = alertasSemResposta(base, "2026-11-12T18:33:00-03:00").map((a) => a.lead.id);
    expect(depois).toContain("L-0061");
  });
  it("o alerta traz a SDR e o tempo de espera", () => {
    const a = alertasSemResposta(base).find((x) => x.lead.id === "L-0062")!;
    expect(a.sdr).toBe("Nina Valença");
    expect(a.minutos).toBe(7);
    expect(tempoEspera(7)).toBe("7 min");
  });
  it("mensagem da SDR tira o lead do alerta", () => {
    const respondido = aplicarEvento(caetano, mensagemSdr(caetano));
    expect(alertasSemResposta([respondido])).toEqual([]);
  });
  it("lead novo de hoje sobe para o topo da fila do dia", () => {
    const fila = filaDoDia(base, scriptsJson as Script[]);
    expect(fila.slice(0, 2).map((x) => x.lead.id)).toEqual(["L-0062", "L-0061"]);
  });
});
