/** Catálogo, variantes e entidades do intérprete local. Autor: Pedro. */
import { describe, expect, it } from "vitest";
import { criarBase } from "../dados";
import { EQUIPE } from "../config";
import { CATALOGO, entender } from "../regras/mdros/entender";
const leads = criarBase();
const gestor = EQUIPE.find((u) => u.papel === "gestor")!;
const lia = EQUIPE.find((u) => u.id === "sdr-1")!;
const semAcento = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "");
describe("MDR OS · catálogo de intenções", () => {
  it("35 intenções únicas (11 da reunião de 13/11) e no mínimo cinco exemplos editáveis por intenção", () => {
    expect(CATALOGO).toHaveLength(35);
    expect(new Set(CATALOGO.map((i) => i.id)).size).toBe(35);
    for (const c of CATALOGO) expect(c.exemplos.length).toBeGreaterThanOrEqual(5);
  });
  for (const c of CATALOGO)
    for (const exemplo of c.exemplos)
      it(`${c.id}: ${exemplo}`, () => {
        expect(entender(exemplo, gestor, leads).intencao).toBe(c.id);
        expect(entender(semAcento(exemplo).toUpperCase(), gestor, leads).intencao).toBe(c.id);
        expect(entender("Por favor, " + exemplo, gestor, leads).intencao).toBe(c.id);
      });
});
describe("MDR OS · entendimento sem coincidência exata", () => {
  it.each([
    ["Quero ver se tem algum lead esperando mais de 5 minutos agora", "novos_sem_resposta"],
    ["Pode mostrar quem está esperando resposta por aqui", "esperando_resposta"],
    ["Hoje como a Lia está indo no atendimento", "sdr"],
    ["Pode me mostrar o tempo de resposta das SDRs hoje", "sdr"],
    ["Mostra os leads parados da Nina essa semana", "parados"],
    ["Como respondo se a pessoa fala que tá caro demais", "como_responder"],
    ["Qual o melhor horário pra ligar pra Bárbara hoje", "horario"],
    ["Pode mostrar a minha fila de agora", "minha_fila"],
    ["Quero a taxa de no-show dessa semana", "no_show"],
    ["Por favor mostra os resultados dos scripts nos últimos 30 dias", "scripts"],
  ])("%s → %s", (pergunta, intencao) => expect(entender(pergunta, gestor, leads).intencao).toBe(intencao));
  it("extrai ids e período sem limitar classificação ao papel", () => {
    const r = entender("Como a Nina está indo nos últimos 30 dias?", lia, leads);
    expect(r.intencao).toBe("sdr");
    expect(r.entidades).toMatchObject({ sdr_id: "sdr-2", periodo: "30dias" });
  });
  it("extrai lead pelo nome e id, sem atribuir a SDR logada", () => {
    expect(entender("Como está a Bárbara?", lia, leads).entidades.lead_id).toBe("L-0061");
    expect(entender("status de L-0012", lia, leads).entidades).toEqual({ lead_id: "L-0012" });
    expect(entender("status L-9999", lia, leads).entidades.lead_id).toBe("L-9999");
  });
  it("não escolhe um lead arbitrário quando o primeiro nome é ambíguo", () => {
    const duplicados = [...leads, { ...leads.find((l) => l.id === "L-0061")!, id: "L-9998", nome: "Bárbara Fictícia" }];
    const r = entender("Como está a Bárbara?", gestor, duplicados);
    expect(r.entidades.lead_id).toBeUndefined();
    expect(r.entidades.lead_ids).toEqual(["L-0061", "L-9998"]);
    expect(entender("Como está a Bárbara Serralva?", gestor, duplicados).entidades.lead_id).toBe("L-0061");
  });
  it("extrai origem e etapa canônicas", () => {
    expect(entender("Funil da Lia, Tráfego, etapa Qualificado, nesta semana", gestor, leads).entidades)
      .toMatchObject({ sdr_id: "sdr-1", origem: "Tráfego", etapa: "qualificacao", periodo: "semana" });
  });
  it("origem é filtro quando a pergunta é sobre uma tarefa operacional", () => {
    expect(entender("Quantos leads parados de origem Tráfego?", gestor, leads).intencao).toBe("parados");
    expect(entender("Como está o funil por origem Tráfego?", gestor, leads).intencao).toBe("funil");
  });
  it("reconhece as objeções de preço e decisor", () => {
    expect(entender("Como respondo tá caro?", lia, leads).entidades.objecao_id).toBe(4);
    expect(entender("O lead disse que precisa falar com o socio", lia, leads).entidades.objecao_id).toBe(1);
  });
  it("duas perguntas reconhecidas pedem esclarecimento", () => {
    const r = entender("Como está o funil e quais calls hoje?", gestor, leads);
    expect(r.intencao).toBeNull();
    expect(r.alternativas).toEqual(["funil", "agenda"]);
  });
  it("horário livre do closer agora tem fonte: a agenda do CRM (reunião de 13/11)", () => {
    expect(entender("Tem horário livre do closer amanhã?", lia, leads).intencao).toBe("horarios_livres");
  });
  it.each(["Como funciona o acompanhamento depois que fecha?", "Qual a previsão do tempo?", "Quero saber sobre astronomia", ""])("preserva lacuna: %s", (p) => {
    const r = entender(p, lia, leads);
    expect(r.intencao).toBeNull();
    expect(r.confianca).toBeLessThan(0.7);
    expect(r.alternativas).toEqual([]);
  });
});
