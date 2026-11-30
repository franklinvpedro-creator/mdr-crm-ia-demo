import { describe, expect, it } from "vitest";
import { resumirCalls } from "../components/CallsChart";
import type { Call } from "../modelo";

const c = (id: string, status: Call["status"], decisor_confirmado: boolean): Call => ({
  id, status, decisor_confirmado, inicio: "2026-11-10T12:00:00-03:00", criada_em: "2026-11-09T12:00:00-03:00", closer: "Demonstração",
});
describe("gráfico de calls", () => {
  const base = [{ calls: [c("1", "realizada", true), c("2", "no_show", false), c("3", "agendada", true), c("4", "cancelada", false), c("5", "reagendada", false)] }];
  it("presença exclui agendadas, canceladas e reagendadas do denominador", () => {
    const r = resumirCalls(base, "todas");
    expect(r.presenca).toBe(.5); expect(r.encerradas).toBe(2); expect(r.total).toBe(5);
    expect(r.series.reduce((s, i) => s + i.n, 0)).toBe(r.total);
  });
  it("segrega confirmação de decisor sem duplicar calls", () => {
    expect(resumirCalls(base, "com").presenca).toBe(1);
    expect(resumirCalls(base, "sem").presenca).toBe(0);
    expect(resumirCalls(base, "com").total + resumirCalls(base, "sem").total).toBe(5);
  });
  it("recorte sem desfecho é N/D, nunca taxa zero inventada", () => {
    expect(resumirCalls([{ calls: [c("3", "agendada", true)] }], "todas").presenca).toBeNull();
    expect(resumirCalls([], "todas").presenca).toBeNull();
  });
});
