/** Testes do playbook, do treino e do checklist antes da call. Autor: Pedro. */
import { describe, expect, it } from "vitest";
import { criarBase } from "../dados";
import scriptsJson from "../dados/scripts.json";
import type { Script } from "../regras/scripts";
import { avisoLinguagem } from "../regras/scripts";
import { PLAYBOOK, TREINOS, avaliarResposta, checklistCall, pendenciasAntesDaCall, resumoTreino } from "../regras/playbook";

const SCRIPTS = scriptsJson as Script[];
const base = criarBase();

describe("Playbook", () => {
  it("cada etapa tem entrada, saída, o que a SDR faz e só scripts aprovados", () => {
    for (const e of PLAYBOOK.etapas) {
      expect(e.entrada && e.saida && e.sdr_faz.length, e.etapa).toBeTruthy();
      for (const id of e.scripts) expect(SCRIPTS.find((s) => s.id === id)?.status, `${e.etapa} ${id}`).toBe("aprovado");
    }
  });
  it("define o BANT inteiro e quem decide, sem promessa", () => {
    expect(Object.keys(PLAYBOOK.bant).sort()).toEqual(["decisor", "necessidade", "orcamento", "prazo"]);
    expect(PLAYBOOK.quem_decide).toMatch(/decide/);
    for (const t of [...Object.values(PLAYBOOK.bant), PLAYBOOK.quem_decide, ...PLAYBOOK.etapas.flatMap((e) => e.sdr_faz)]) expect(avisoLinguagem(t)).toEqual([]);
  });
});

describe("Modo treino", () => {
  const t = TREINOS[0];
  it("resposta boa à objeção de preço vira ponto forte", () => {
    const v = avaliarResposta(t.turnos[0], "Os valores a gente apresenta na call, com calma. O que mais pesa na sua rotina hoje?");
    expect(v.fortes.map((f) => f.regra)).toContain("valores_call");
    expect(v.bloqueios).toEqual([]);
  });
  it("preço citado e promessa aparecem no checklist do fim, sem nota", () => {
    const r = resumoTreino(t, ["Custa R$ 997 e você vai faturar 30 mil por mês.", "Entendi.", "Tá bom."]);
    expect(r.bloqueios.map((b) => b.regra)).toContain("promessa");
    expect(r.oportunidades.map((o) => o.regra)).toEqual(expect.arrayContaining(["preco", "aberta", "decisor"]));
    expect(r).not.toHaveProperty("nota");
  });
});

describe("Checklist antes da call", () => {
  it("lista BANT, decisores e os dois lembretes da próxima call", () => {
    const l = base.find((x) => checklistCall(x));
    expect(l).toBeTruthy();
    const c = checklistCall(l!)!;
    expect(c.itens.map((i) => i.id)).toEqual(["bant", "decisor", "vespera", "uma_hora"]);
  });
  it("call nas próximas 24 h com item faltando vira pendência do gestor", () => {
    for (const p of pendenciasAntesDaCall(base)) expect(p.texto).toMatch(/^Call em menos de 24 h\. Falta:/);
  });
});
