/** Testes do uso dos scripts: amostra mínima, versões, comparação e aderência. Autor: Pedro. */
import { describe, expect, it } from "vitest";
import { criarBase } from "../dados";
import scriptsJson from "../dados/scripts.json";
import usoJson from "../dados/uso-scripts.json";
import type { Script } from "../regras/scripts";
import {
  AMOSTRA_MINIMA,
  aderenciaConversa,
  comparar,
  desempenho,
  metricas,
  objecoesSemResposta,
  usos,
  type Uso,
} from "../regras/uso";

const SCRIPTS = scriptsJson as Script[];
const base = criarBase();
const todos = usos(base);

describe("Uso dos scripts: dados", () => {
  it("cada uso aponta para uma mensagem de SDR que existe e para um script da biblioteca", () => {
    for (const u of usoJson as Uso[]) {
      const l = base.find((x) => x.id === u.lead_id)!;
      const e = l.eventos.find((x) => x.id === u.evento_id)!;
      expect(e.autor.papel).toBe("sdr");
      const s = SCRIPTS.find((x) => x.id === u.script_id)!;
      expect(s).toBeTruthy();
      expect([s.versao, ...s.historico.map((h) => h.versao)]).toContain(u.versao);
    }
  });
  it("é determinístico: os ids são únicos e estáveis", () => {
    const ids = (usoJson as Uso[]).map((u) => u.evento_id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("Uso dos scripts: métricas", () => {
  it("só mostra percentual com pelo menos 20 usos", () => {
    const tabela = desempenho(base, SCRIPTS);
    for (const l of tabela) {
      if (l.m.baseResposta < AMOSTRA_MINIMA) expect(l.m.resposta24).toBeNull();
      if (l.m.usos < AMOSTRA_MINIMA) expect(l.m.pequena).toBe(true);
    }
    const v1 = tabela.find((l) => l.script.id === "s-abertura-whatsapp" && l.versao === 1)!;
    expect(v1.m.usos).toBeGreaterThanOrEqual(AMOSTRA_MINIMA);
    expect(v1.m.resposta24).not.toBeNull();
  });
  it("separa por versão quando o script tem mais de uma em uso", () => {
    const linhas = desempenho(base, SCRIPTS).filter((l) => l.script.id === "s-abertura-whatsapp");
    expect(linhas.map((l) => l.versao)).toEqual([null, 1, 2]);
    expect(linhas[0].m.usos).toBe(linhas[1].m.usos + linhas[2].m.usos);
  });
  it("mensagem registrada agora com script entra na conta", () => {
    const l = base.find((x) => x.id === "L-0012")!;
    const extra = {
      ...l,
      eventos: [
        ...l.eventos,
        { id: "novo-uso", lead_id: l.id, tipo: "mensagem" as const, em: "2026-11-12T18:30:00-03:00", canal: "whatsapp" as const, direcao: "saida" as const, autor: { id: l.sdr_id, nome: "Lia Venturi", papel: "sdr" as const }, texto: "Oi", payload: { script_id: "s-convite-decisor", versao: 1, editado: true } },
      ],
    };
    expect(usos([extra]).some((u) => u.evento_id === "novo-uso" && u.editado)).toBe(true);
  });
  it("comparação traz a amostra de cada lado e o aviso", () => {
    const ab = todos.filter((u) => u.script_id === "s-abertura-whatsapp");
    const c = comparar({ rotulo: "v1", us: ab.filter((u) => u.versao === 1) }, { rotulo: "v2", us: ab.filter((u) => u.versao === 2) });
    expect(c.aviso).toBe("Indicativo, não conclusivo.");
    expect(c.a.m.usos + c.b.m.usos).toBe(ab.length);
    expect(c.b.m.pequena).toBe(c.b.m.usos < AMOSTRA_MINIMA);
  });
  it("sem usos não há percentual nem mediana", () => {
    expect(metricas([])).toMatchObject({ usos: 0, resposta24: null, agendamento7: null, editadas: null, medianaMin: null, pequena: true });
  });
});

describe("Uso dos scripts: aderência e relatório", () => {
  it("checklist ganha Seguiu o roteiro, sem nota", () => {
    const comPulo = base.find((l) => (usoJson as Uso[]).some((u) => u.lead_id === l.id && u.aderencia === "pulou"))!;
    const a = aderenciaConversa(comPulo)!;
    expect(a.resultado).toBe("oportunidade");
    expect(a).not.toHaveProperty("nota");
    const seguiu = base.find((l) => {
      const x = aderenciaConversa(l);
      return x?.resultado === "forte";
    });
    expect(seguiu).toBeTruthy();
  });
  it("lista objeções frequentes sem resposta aprovada", () => {
    const o = objecoesSemResposta(base, SCRIPTS);
    for (const x of o) expect(["preço", "cônjuge ou sócio", "vou pensar"]).not.toContain(x.tipo);
    expect(o.map((x) => x.tipo)).toEqual(expect.arrayContaining(["já tentou agência", "não confia"]));
  });
});
