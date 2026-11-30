/** Testes de call, lembrete e agenda. Autor: Pedro. */
import { describe, expect, it } from "vitest";
import { criarBase } from "../dados";
import { REGUA } from "../config";
import { aplicarEvento } from "../regras/motor";
import { avisoLinguagem } from "../regras/scripts";
import { agenda, lembretesDaCall, payloadReagendar, proximoHorario, sugerirReagendar } from "../regras/agenda";
import type { Evento } from "../modelo";

const base = criarBase();
const silvia = base.find((l) => l.id === "L-0046")!;
const call = silvia.calls[0];

describe("Lembretes da call", () => {
  it("marcar call gera três lembretes: 24 h, 2 h e 10 min antes", () => {
    const r = lembretesDaCall(silvia, call);
    expect(r.map((x) => x.rotulo)).toEqual(["24 h antes", "2 h antes", "10 min antes"]);
    const inicio = new Date(call.inicio).getTime();
    expect(r.map((x) => (inicio - new Date(x.em).getTime()) / 60000)).toEqual([1440, 120, 10]);
  });
  it("texto fixo com link fictício da reunião, sem promessa nem urgência", () => {
    for (const x of lembretesDaCall(silvia, call)) {
      expect(x.texto).toContain("https://reuniao.mdr.exemplo/l-0046-c1");
      expect(avisoLinguagem(x.texto)).toEqual([]);
    }
  });
  it("lembrete que já passou do horário aparece como tal; o resto fica programado", () => {
    const r = lembretesDaCall(silvia, call, REGUA.agora);
    expect(r.find((x) => x.rotulo === "24 h antes")!.status).toBe("horário passou");
    expect(r.find((x) => x.rotulo === "2 h antes")!.status).toBe("programado");
  });
  it("call cancelada ou reagendada não gera lembrete; não contatar não recebe", () => {
    expect(lembretesDaCall(silvia, { ...call, status: "cancelada" })).toEqual([]);
    expect(lembretesDaCall(silvia, { ...call, status: "reagendada" })).toEqual([]);
    expect(lembretesDaCall({ ...silvia, nao_contatar: true }, call)).toEqual([]);
  });
});

describe("Reagendar em 1 clique", () => {
  it("lead que avisa que não vai poder ganha a sugestão, no próximo dia útil no mesmo horário", () => {
    const s = sugerirReagendar(silvia)!;
    expect(s.call.id).toBe("L-0046-C1");
    expect(s.novoInicio).toBe(new Date("2026-11-16T15:00:00-03:00").toISOString());
    expect(proximoHorario("2026-11-14T15:00:00-03:00")).toBe(new Date("2026-11-16T15:00:00-03:00").toISOString());
  });
  it("sexta vai para segunda; sábado só se liberado na régua", () => {
    expect(proximoHorario("2026-11-13T15:00:00-03:00")).toBe("2026-11-16T18:00:00.000Z");
    expect(proximoHorario("2026-11-13T15:00:00-03:00", [1,2,3,4,5,6])).toBe("2026-11-14T18:00:00.000Z");
    expect(() => proximoHorario("2026-11-13T15:00:00-03:00", [])).toThrow();
  });
  it("reagendar liga a call nova à anterior (call_pai) e a anterior vira reagendada", () => {
    const s = sugerirReagendar(silvia)!;
    const ev: Evento = {
      id: "t-reag",
      lead_id: silvia.id,
      tipo: "agenda",
      em: REGUA.agora,
      canal: "agenda",
      direcao: "interno",
      autor: { id: "sdr-2", nome: "Nina Valença", papel: "sdr" },
      texto: "Call reagendada a pedido do lead.",
      payload: payloadReagendar(s),
    };
    const depois = aplicarEvento(silvia, ev);
    const nova = depois.calls.find((c) => c.call_pai === "L-0046-C1")!;
    expect(nova.inicio).toBe(s.novoInicio);
    expect(depois.calls.find((c) => c.id === "L-0046-C1")!.status).toBe("reagendada");
    expect(lembretesDaCall(depois, depois.calls.find((c) => c.id === "L-0046-C1")!)).toEqual([]);
    expect(lembretesDaCall(depois, nova)).toHaveLength(3);
    expect(sugerirReagendar(depois)).toBeNull();
  });
  it("sem aviso do lead não sugere; não contatar também não", () => {
    const breno = base.find((l) => l.id === "L-0002")!;
    expect(sugerirReagendar(breno)).toBeNull();
    expect(sugerirReagendar({ ...silvia, nao_contatar: true })).toBeNull();
  });
});

describe("Agenda do dia e da semana", () => {
  it("semana traz as calls futuras em ordem; dia traz só as de hoje", () => {
    const semana = agenda(base, "semana");
    expect(semana.map((i) => i.call.id)).toEqual(expect.arrayContaining(["L-0046-C1", "L-0002-C1", "L-0004-C2"]));
    for (let i = 1; i < semana.length; i++) expect(semana[i - 1].call.inicio <= semana[i].call.inicio).toBe(true);
    for (const i of agenda(base, "dia")) expect(i.call.inicio.slice(0, 10)).toBe("2026-11-12");
  });
});
