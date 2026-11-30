import { it, expect } from "vitest";
import { writeFileSync } from "node:fs";
import { criarBase } from "../dados";
import { painel, filtrosIniciais } from "../regras/metricas";
import { REGUA } from "../config";
it("exporta as contas da base fictícia para conferência", () => {
  const p = painel(criarBase(), filtrosIniciais);
  expect(p.base.length).toBe(62);
  writeFileSync(
    "docs/metricas-base-ficticia.json",
    JSON.stringify(
      {
        autor: "Pedro",
        relogio: REGUA.agora,
        leads: p.base.length,
        recebido: p.recebido,
        vendas: p.vendas,
        funil: p.funil,
        sdrs: p.sdrs,
        mes: p.mes,
        perdas: p.perdas,
      },
      null,
      2,
    ),
  );
});
