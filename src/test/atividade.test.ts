import { describe, expect, it } from "vitest";
import { agregarAtividade } from "../components/AtividadeChart";
import { criarBase } from "../dados";
import { REGUA } from "../config";
import { filtrar, filtrosIniciais, inicioPeriodo } from "../regras/metricas";
import type { Lead } from "../modelo";

describe("atividade diária do painel", () => {
  it("fecha as entradas e contatos com a mesma coorte, sem eventos futuros", () => {
    const base = filtrar(criarBase(), filtrosIniciais);
    const dias = agregarAtividade(base, "30dias");
    const inicio = Date.parse(inicioPeriodo(REGUA.agora, "30dias"));
    const fim = Date.parse(REGUA.agora);
    const contatos = base
      .flatMap((l) => l.eventos)
      .filter(
        (e) =>
          e.direcao === "saida" &&
          ["mensagem", "audio", "ligacao"].includes(e.tipo) &&
          Date.parse(e.em) >= inicio &&
          Date.parse(e.em) <= fim,
      );
    expect(dias.reduce((n, d) => n + d.leads, 0)).toBe(base.length);
    expect(dias.reduce((n, d) => n + d.contatos, 0)).toBe(contatos.length);
    expect(dias.some((d) => d.leads === 0)).toBe(true);
  });

  it("respeita SDR, origem, busca e período recebidos do painel", () => {
    const todos = criarBase();
    const filtros = {
      ...filtrosIniciais,
      sdr: todos[0].sdr_id,
      origem: todos[0].origem,
      busca: todos[0].nome,
    };
    const base = filtrar(todos, filtros);
    const dados = agregarAtividade(base, filtros.periodo);
    expect(base).toHaveLength(1);
    expect(dados.reduce((n, d) => n + d.leads, 0)).toBe(1);
    expect(
      agregarAtividade([], "semana").every(
        (d) => d.leads === 0 && d.contatos === 0,
      ),
    ).toBe(true);
  });

  it("agrupa a virada UTC no dia de Fortaleza e exclui eventos depois do relógio", () => {
    const evento = criarBase()[0].eventos.find((e) => e.tipo === "mensagem")!;
    const base: Pick<Lead, "created_at" | "eventos">[] = [
      {
        created_at: "2026-11-12T01:00:00Z",
        eventos: [
          {
            ...evento,
            tipo: "mensagem",
            direcao: "saida",
            em: "2026-11-12T01:10:00Z",
          },
          {
            ...evento,
            tipo: "audio",
            direcao: "entrada",
            em: "2026-11-12T01:20:00Z",
          },
          {
            ...evento,
            tipo: "ligacao",
            direcao: "saida",
            em: "2026-11-12T23:00:00Z",
          },
        ],
      },
    ];
    const dados = agregarAtividade(base, "semana", "2026-11-12T18:30:00-03:00");
    expect(dados.find((d) => d.dia === "2026-11-11")).toMatchObject({
      leads: 1,
      contatos: 1,
    });
    expect(dados.find((d) => d.dia === "2026-11-12")).toMatchObject({
      leads: 0,
      contatos: 0,
    });
  });
});
