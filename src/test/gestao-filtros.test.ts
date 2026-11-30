import { describe, expect, it } from "vitest";
import { criarBase } from "../dados";
import { filtrosIniciais, filtrar, inicioPeriodo, painel, type Filtros } from "../regras/metricas";
import { diario } from "../regras/diario";
import { REGUA } from "../config";

const base = criarBase();
const alvo = { ...base[0], nome: "Dra. Íris Horizonte", cidade: "São Cristal", especialidade: "Clínica médica", etapa: "novo" as const };
const filtro = (f: Partial<Filtros>) => ({ ...filtrosIniciais, ...f });

describe("Gestão · recortes que não escondem ou misturam informação", () => {
  it.each(["iris horizonte", "  ÍRIS HORIZONTE  ", "sao cristal", "clinica medica", alvo.id])("encontra por nome, cidade, especialidade ou ID: %s", busca => {
    expect(filtrar([alvo], filtro({ busca }))).toHaveLength(1);
  });
  it("espaços em branco não excluem a base", () => {
    expect(filtrar(base, filtro({ busca: "   " }))).toHaveLength(base.length);
  });
  it("combina SDR, origem, etapa e busca em vez de somar recortes", () => {
    expect(filtrar([alvo], filtro({ sdr: alvo.sdr_id, origem: alvo.origem, etapa: alvo.etapa, busca: "Íris" }))).toHaveLength(1);
    expect(filtrar([alvo], filtro({ sdr: "sem-carteira", origem: alvo.origem, etapa: alvo.etapa, busca: "Íris" }))).toHaveLength(0);
    expect(filtrar([alvo], filtro({ etapa: "vendido" }))).toHaveLength(0);
  });
  it("não mistura outra SDR no painel nem no diário", () => {
    const f = filtro({ sdr: "sdr-1" });
    expect(painel(base, f).sdrs.map(x => x.id)).toEqual(["sdr-1"]);
    expect(diario(base, f, REGUA.agora.slice(0, 10)).map(x => x.id)).toEqual(["sdr-1"]);
  });
  it("busca e etapa continuam valendo nos números do mês", () => {
    const resultado = painel(base, filtro({ busca: "pessoa inexistente" }));
    expect(resultado.mes.marcadas).toBe(0);
    expect(resultado.mes.indicados).toBe(0);
    const porEtapa = painel(base, filtro({ etapa: "novo" }));
    const somenteNovos = painel(base.filter(x => x.etapa === "novo"), filtrosIniciais);
    expect(porEtapa.mes).toEqual(somenteNovos.mes);
  });
  it("recorte vazio produz zero sem conversão inventada", () => {
    const resultado = painel(base, filtro({ busca: "pessoa inexistente" }));
    expect(resultado.base).toHaveLength(0);
    expect(resultado.recebido).toBe(0);
    expect(resultado.leadQualPct).toBeNull();
    expect(resultado.noshowPct).toBeNull();
    expect(resultado.quebra).toBeUndefined();
  });
  it("hoje começa à meia-noite de Fortaleza", () => {
    expect(new Date(inicioPeriodo(REGUA.agora, "hoje")).toISOString()).toBe("2026-11-12T03:00:00.000Z");
  });
  it("sete dias exclui o instante anterior ao limite e inclui o limite", () => {
    const de = inicioPeriodo(REGUA.agora, "7dias");
    const dentro = { ...alvo, created_at: de };
    const fora = { ...alvo, id: "fora", created_at: new Date(new Date(de).getTime() - 1).toISOString() };
    expect(filtrar([dentro, fora], filtro({ periodo: "7dias" })).map(x => x.id)).toEqual([alvo.id]);
  });
  it("não inclui entradas futuras no recorte", () => {
    expect(filtrar([{ ...alvo, created_at: "2026-12-01T09:00:00-03:00" }], filtro({ periodo: "hoje" }))).toHaveLength(0);
  });
});
