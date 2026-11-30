import { describe, it, expect } from "vitest";
import Ajv from "ajv";
import schema from "../../ia/schema.json";
import analises from "../dados/analises.json";
import { sementes, criarBase } from "../dados";
import { aplicarEvento, iniciarLead, ms, fatosEfetivos } from "../regras/motor";
import { painel, filtrosIniciais, followups } from "../regras/metricas";
import { diario } from "../regras/diario";
import { REGUA } from "../config";
const validate = new Ajv({ strict: false, allErrors: true }).compile(schema);
describe("Análises fictícias verificáveis", () => {
  it.each(analises.map((a) => [a.lead_id, a] as const))(
    "%s respeita o schema e usa trechos existentes",
    (id, a) => {
      expect(validate(a), JSON.stringify(validate.errors)).toBe(true);
      expect(new Set(a.qualidade.map((q) => q.item)).size).toBe(11);
      const seed = sementes.find((s) => s.id === id)!;
      const textos = seed.eventos
        .filter(
          (e) =>
            ms(e.em) <= ms(a.analisado_em) &&
            ["mensagem", "audio", "resumo_ligacao"].includes(e.tipo),
        )
        .map((e) => e.texto)
        .join("\n");
      function walk(o: any) {
        if (o && typeof o === "object") {
          for (const [k, v] of Object.entries(o)) {
            if (k === "trecho" && v) expect(textos, `${id}: ${v}`).toContain(v);
            else if (typeof v === "object") walk(v);
          }
        }
      }
      walk(a);
    },
  );
  it("não atribui decisor ao formulário nem confunde renda com orçamento", () => {
    for (const s of sementes) {
      for (const e of s.eventos.filter((e) => e.tipo === "bant"))
        expect(e.payload?.formulario).not.toHaveProperty("decisor");
    }
    const s = criarBase().find((l) => l.cenario === 3)!;
    expect(fatosEfetivos(s)?.bant.orcamento.status).not.toBe("colhido");
  });
  it.each(sementes.filter((s) => [1, 2, 4, 11].includes(s.cenario || 0)))(
    "cenário $cenario percorre todo o histórico sem vazar fatos futuros",
    (seed) => {
      let l = iniciarLead(seed);
      expect(fatosEfetivos(l)?.bant.orcamento.status).toBe("nao_colhido");
      for (const e of seed.eventos) l = aplicarEvento(l, e);
      expect(l).toEqual(criarBase().find((x) => x.id === seed.id));
      const antesAnalise = seed.eventos
        .slice(
          0,
          seed.eventos.findIndex((e) => e.tipo === "analise"),
        )
        .reduce((x, e) => aplicarEvento(x, e), iniciarLead(seed));
      expect(antesAnalise.analise).toBeNull();
    },
  );
  it("as ligações atendidas terminam antes do resumo da SDR", () => {
    const s = sementes.find((s) => s.cenario === 11)!;
    const c = s.eventos.find((e) => e.tipo === "ligacao" && e.atendida)!,
      res = s.eventos.find((e) => e.tipo === "resumo_ligacao")!;
    expect(ms(res.em)).toBeGreaterThanOrEqual(
      ms(c.em) + (c.duracao || 0) * 1000,
    );
  });
  it("cenário de opt-out não tem contato posterior", () => {
    const l = criarBase().find((l) => l.cenario === 8)!;
    const stop = l.eventos.find((e) => e.payload?.opt_out)!;
    expect(
      l.eventos.filter((e) => e.direcao === "saida" && ms(e.em) > ms(stop.em)),
    ).toHaveLength(0);
    expect(followups(l)).toHaveLength(0);
  });
});
describe("Contas auditáveis", () => {
  it("tem a quebra esperada e o contraste entre SDRs", () => {
    const p = painel(criarBase(), filtrosIniciais);
    expect(p.quebra).toBe("respondido");
    expect(p.sdrs[0].respostaRapida!).toBeGreaterThan(
      p.sdrs[1].respostaRapida!,
    );
    expect(p.sdrs[0].bantPct!).toBeLessThan(p.sdrs[1].bantPct!);
  });
  it("calls sem decisor concentram no-show e reagendamento", () => {
    const calls = criarBase().flatMap((l) => l.calls);
    const sem = calls.filter((c) => !c.decisor_confirmado),
      com = calls.filter((c) => c.decisor_confirmado);
    expect(
      sem.filter((c) => c.status === "no_show").length / sem.length,
    ).toBeGreaterThan(
      com.filter((c) => c.status === "no_show").length / com.length,
    );
    expect(
      calls.filter((c) => c.call_pai).every((c) => !c.decisor_confirmado),
    ).toBe(true);
  });
  it("diário conta só os eventos do dia e SDR escolhidos", () => {
    const b = criarBase(),
      rows = diario(b, filtrosIniciais, "2026-11-12");
    for (const row of rows) {
      const esperado = b
        .filter((l) => l.sdr_id === row.id)
        .flatMap((l) => l.eventos)
        .filter(
          (e) =>
            e.em.startsWith("2026-11-12") &&
            e.direcao === "saida" &&
            ["mensagem", "audio"].includes(e.tipo),
        ).length;
      expect(row.mensagens).toBe(esperado);
    }
  });
  it("apenas datas passadas entram na base", () => {
    for (const s of sementes)
      for (const e of s.eventos)
        expect(ms(e.em)).toBeLessThanOrEqual(ms(REGUA.agora));
  });
});
