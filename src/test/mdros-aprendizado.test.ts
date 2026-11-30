/** Memória, limites e aprovação sem alterar o CRM. Autor: Pedro. */
import { describe, expect, it } from "vitest";
import type { Script } from "../regras/scripts";
import { EQUIPE, REGUA } from "../config";
import { criarBase } from "../dados";
import { memoriaInicial } from "../dados/mdros";
import { entender } from "../regras/mdros/entender";
import { CONFIG, aprovarEstrategia, criarRegistro, descartarEstrategia, dicasParaUsuario, marcarFeedback, registrarPergunta, respostaPadraoPara, resumirAprendizados, temaDaPergunta } from "../regras/mdros/aprendizado";
import type { EstadoMemoriaOS, EstrategiaOS, RegistroPerguntaOS } from "../regras/mdros/memoria-tipos";
import type { Entendimento, UsuarioOS } from "../regras/mdros/tipos";

const gestor = EQUIPE.find((p) => p.papel === "gestor")!;
const lia = EQUIPE.find((p) => p.id === "sdr-1")!;
const nina = EQUIPE.find((p) => p.id === "sdr-2")!;
const base = criarBase();
const agora = REGUA.agora;
const estado = (): EstadoMemoriaOS => ({ historico: [], decisoes: [] });
const registro = (id: string, texto: string, quem: UsuarioOS = lia, em = agora, ajudou: "sim" | "nao" | null = null) => {
  const e = entender(texto, quem, base);
  return criarRegistro(id, texto, quem, em, e, { status: e.intencao ? "respondida" : "lacuna", ferramenta: null }, ajudou);
};
const comPerguntas = (texto: string, n: number, quem: UsuarioOS = lia, ajudou: "sim" | "nao" | null = null) => ({ historico: Array.from({ length: n }, (_, i) => registro(`T-${i}`, texto, quem, agora, ajudou)), decisoes: [] } satisfies EstadoMemoriaOS);
const resumo = (e: EstadoMemoriaOS) => resumirAprendizados(e, gestor, agora)!;
const sugestao = (tipo: EstrategiaOS["tipo"], tema?: string) => resumo(memoriaInicial()).sugeridas.find((s) => s.tipo === tipo && (!tema || s.tema === tema))!;

describe("MDR OS · memória das perguntas", () => {
  it("máscara remove telefone, e-mail e CPF antes de guardar, sem copiar a resposta", () => {
    const r = criarRegistro("privado", "Meu telefone é +55 (11) 99876-5432, e-mail teste@mdr.exemplo e CPF 123.456.789-00.", lia, agora,
      { intencao: null, entidades: {}, confianca: 0, alternativas: [] },
      { status: "lacuna", ferramenta: null, resumo: "Não deve ficar salvo" } as never);
    expect(r.texto).toContain("[telefone oculto]");
    expect(r.texto).toContain("[e-mail oculto]");
    expect(r.texto).toContain("[documento oculto]");
    expect(r).not.toHaveProperty("resposta");
    expect(r).not.toHaveProperty("resumo");
    expect(JSON.stringify(r)).not.toMatch(/99876|teste@|123\.456/);
  });
  it("entidades da memória são IDs e valores fechados", () => {
    const e: Entendimento = { intencao: "lead", confianca: 1, alternativas: [], entidades: { lead_id: "L-0012", lead_ids: ["L-0012", "L-0012", "alguem@exemplo.com"], sdr_id: "sdr-1", origem: "Instagram orgânico", etapa: "respondido", periodo: "semana", objecao_id: 4 } };
    const r = criarRegistro("ids", "Como está L-0012?", lia, agora, e, { status: "respondida", ferramenta: "lead" });
    expect(r.entidades).toEqual({ lead_id: "L-0012", lead_ids: ["L-0012"], sdr_id: "sdr-1", origem_id: "instagram-organico", etapa_id: "respondido", periodo: "semana", objecao_id: 4 });
    const ruim = criarRegistro("ids2", "Pergunta", lia, agora, { ...e, entidades: { origem: "texto pessoal", sdr_id: "alguem", lead_id: "email@exemplo.com", etapa: "inexistente", objecao_id: 999 } }, { status: "lacuna", ferramenta: "segredo@exemplo.com" });
    expect(ruim.entidades).toEqual({});
    expect(ruim.ferramenta).toBeNull();
  });
  it("registrar é imutável e idempotente por id", () => {
    const antes = estado(), r = registro("nova", "Quem eu chamo agora?");
    const depois = registrarPergunta(antes, r);
    expect(antes.historico).toEqual([]);
    expect(depois.historico).toHaveLength(1);
    expect(registrarPergunta(depois, r)).toBe(depois);
    r.texto = "mudou fora";
    expect(depois.historico[0].texto).not.toBe("mudou fora");
  });
  it("registrar não deixa campos extras entrarem na memória", () => {
    const r = { ...registro("excesso", "Quem eu chamo agora?"), resposta: { telefone: "segredo" } };
    expect(registrarPergunta(estado(), r).historico[0]).not.toHaveProperty("resposta");
  });
  it("feedback é da própria pergunta, sem mutação nem repetição de registros", () => {
    const antes = registrarPergunta(estado(), registro("avaliada", "Quem eu chamo agora?"));
    const depois = marcarFeedback(antes, "avaliada", "nao", lia);
    expect(antes.historico[0].ajudou).toBeNull();
    expect(depois.historico[0].ajudou).toBe("nao");
    expect(depois.historico).toHaveLength(1);
    expect(() => marcarFeedback(depois, "avaliada", "sim", nina)).toThrow("própria pergunta");
    expect(() => marcarFeedback(depois, "avaliada", "sim", gestor)).toThrow("própria pergunta");
  });
  it("calcula percentuais só entre quem avaliou", () => {
    const e = comPerguntas("Quem eu chamo agora?", 3);
    e.historico[0].ajudou = "sim";
    e.historico[1].ajudou = "nao";
    expect(resumo(e).maisPerguntado[0].ajudouPct).toBe(50);
    e.historico.forEach((r) => r.ajudou = null);
    expect(resumo(e).maisPerguntado[0].ajudouPct).toBeNull();
  });
  it("a janela exclui futuro e perguntas antigas", () => {
    const e = estado();
    e.historico = [registro("recente", "Quem eu chamo agora?"), registro("velha", "Quem eu chamo agora?", lia, "2026-10-29T10:00:00-03:00"), registro("futura", "Quem eu chamo agora?", lia, "2026-11-13T10:00:00-03:00")];
    expect(resumo(e).maisPerguntado[0].total).toBe(1);
  });
  it("tema une nomes de leads e variantes da mesma objeção", () => {
    const a = "Que horas ligo pra Bárbara?", b = "Que horas ligo para L-0012?";
    expect(temaDaPergunta(a, entender(a, lia, base))).toBe(temaDaPergunta(b, entender(b, lia, base)));
    const c = "Como respondo preciso falar com meu marido?", d = "O lead disse que vai falar com o sócio";
    expect(temaDaPergunta(c, entender(c, lia, base))).toBe("objecao:1");
    expect(temaDaPergunta(d, entender(d, lia, base))).toBe("objecao:1");
  });
  it("tema une lacunas de orientação e de disponibilidade, sem misturá-las", () => {
    const perguntas = ["Tem horário livre do closer amanhã?", "Qual a disponibilidade do closer?", "Como funciona o acompanhamento depois que fecha?", "Como é o acompanhamento após a venda?"];
    const ts = perguntas.map((t) => temaDaPergunta(t, entender(t, lia, base)));
    // Reunião de 13/11: horários livres saem das lacunas; a agenda do CRM responde.
    expect(ts).toEqual(["horarios_livres", "horarios_livres", "lacuna:acompanhamento", "lacuna:acompanhamento"]);
  });
});

describe("MDR OS · histórico inicial e regras R1 a R4", () => {
  it("carrega 60 perguntas sem resposta inteira e reclassifica os temas", () => {
    const e = memoriaInicial();
    expect(e.historico).toHaveLength(60);
    expect(e.historico.every((r) => !Object.hasOwn(r, "resposta"))).toBe(true);
    expect(e.historico.every((r) => r.texto && r.usuario_id)).toBe(true);
  });
  it("a janela tem os padrões exatos da base fictícia", () => {
    const r = resumo(memoriaInicial()), t = (id: string) => r.maisPerguntado.find((x) => x.tema === id)!;
    expect(r.maisPerguntado.reduce((n, x) => n + x.total, 0)).toBe(39);
    expect(t("objecao:1").total).toBe(7);
    expect(t("objecao:1").porUsuario.map((u) => [u.id, u.total]).sort()).toEqual([["sdr-1", 4], ["sdr-2", 3]]);
    expect(t("minha_fila").total).toBe(9);
    expect(t("horario").total).toBe(4);
    expect(t("objecao:4").total).toBe(3);
    expect(t("horarios_livres").total).toBe(4);
    expect(r.maisPerguntado.some((x) => x.tema === "lacuna:agenda_disponivel")).toBe(false);
    expect(t("lacuna:acompanhamento").semResposta).toBe(3);
    expect(t("quentes_insta").naoAjudou).toBe(2);
    expect(t("funil").total).toBe(6);
  });
  it("R1 gera treino da objeção e atalhos; gestor só aparece no resumo", () => {
    const r = resumo(memoriaInicial());
    expect(r.sugeridas.find((s) => s.tema === "objecao:1" && s.tipo === "treino")?.evidencia).toContain("7 vezes");
    expect(r.sugeridas.find((s) => s.tema === "minha_fila" && s.tipo === "atalho")?.dica).toContain("Prospecção");
    expect(r.sugeridas.find((s) => s.tema === "horario" && s.tipo === "atalho")?.dica).toContain("conversa");
    expect(r.sugeridas.some((s) => s.tema === "funil")).toBe(false);
  });
  it("R1: a melhoria de horários livres foi feita (reunião de 13/11) e sai da lista, sem resposta padrão que invente horários", () => {
    const r = resumo(memoriaInicial());
    expect(r.sugeridas.some((s) => s.tema === "lacuna:agenda_disponivel")).toBe(false);
    expect(r.sugeridas.some((s) => s.tema === "horarios_livres" && s.tipo === "resposta_padrao")).toBe(false);
  });
  it("R1 situação sem orientação oferece rascunho, nunca script aprovado", () => {
    const r = resumo(comPerguntas("Como respondo quando o lead quer um material diferente?", 3));
    const s = r.sugeridas.find((x) => x.tipo === "script_novo")!;
    expect(s).toBeTruthy();
    expect(s.script?.corpo).toMatch(/^E aí, \{\{nome\}\}, beleza\?/);
    expect(s.script).not.toHaveProperty("aprovado_por");
    expect(s.script?.status).not.toBe("aprovado");
  });
  it("R1 não cria script se a orientação já foi aprovada na biblioteca", () => {
    const e = comPerguntas("Como respondo quando o lead quer um material diferente?", 3);
    const nova = resumo(e).sugeridas.find((x) => x.tipo === "script_novo")!;
    const script = { ...nova.script, id: "s-aprovado", versao: 1, status: "aprovado", autor: "Caio Alvor", historico: [] } as Script;
    const r = resumirAprendizados(e, gestor, agora, CONFIG, [script])!;
    expect(r.sugeridas.some((x) => x.tipo === "script_novo")).toBe(false);
    expect(r.sugeridas.find((x) => x.id === nova.id)?.tipo).toBe("atalho");
    script.status = "rascunho";
    expect(resumirAprendizados(e, gestor, agora, CONFIG, [script])!.sugeridas.some((x) => x.tipo === "script_novo")).toBe(true);
  });
  it("R2 orientação sem resposta oferece resposta padrão vazia para o gestor escrever", () => {
    const s = sugestao("resposta_padrao", "lacuna:acompanhamento");
    expect(s).toBeTruthy();
    expect(s.dica).toBe("");
    expect(s.evidencia).toContain("3 perguntas sem resposta");
  });
  it("R3 coaching só quando uma SDR repete e a outra não pergunta", () => {
    const r = resumo(memoriaInicial());
    const s = r.sugeridas.find((x) => x.tipo === "coaching" && x.tema === "objecao:4")!;
    expect(s.usuario_id).toBe(lia.id);
    expect(s.privado).toBe(true);
    expect(s.dica).toContain("Ponto forte");
    expect(s.dica).toContain("3 vezes");
    expect(s.dica).toContain("Oportunidade");
    expect(r.sugeridas.some((x) => x.tipo === "coaching" && x.tema === "objecao:1")).toBe(false);
  });
  it("R4 considera duas avaliações negativas, sem exigir três perguntas", () => {
    const e = comPerguntas("Quem está quente no Insta?", 2, nina, "nao");
    const s = resumo(e).sugeridas.find((x) => x.tipo === "revisar_resposta")!;
    expect(s.evidencia).toContain("2 avaliações Não ajudou em 2 perguntas");
  });
  it("limites e revisão do config governam as sugestões", () => {
    const e = memoriaInicial();
    const nenhum = resumirAprendizados(e, gestor, agora, { ...CONFIG, minimoRepeticoes: 100, minimoNaoAjudou: 100 })!;
    expect(nenhum.sugeridas).toEqual([]);
    const custom = resumirAprendizados(e, gestor, agora, { ...CONFIG, revisarEmDias: 2 })!;
    expect(custom.sugeridas.every((s) => new Date(s.revisao_em).getTime() - new Date(agora).getTime() === 2 * 86400000)).toBe(true);
    expect(resumirAprendizados(e, gestor, agora, { ...CONFIG, janelaDias: 1 })!.maisPerguntado.reduce((n, t) => n + t.total, 0)).toBeLessThan(39);
  });
});

describe("MDR OS · aprovação, descarte e privacidade", () => {
  it("SDR não recebe aprendizados nem pode aprovar ou descartar", () => {
    const e = memoriaInicial(), s = sugestao("treino");
    expect(resumirAprendizados(e, lia, agora)).toBeNull();
    expect(() => aprovarEstrategia(e, s, lia, agora)).toThrow("Só o gestor");
    expect(() => descartarEstrategia(e, s, nina, agora, "Rever depois")).toThrow("Só o gestor");
    expect(() => aprovarEstrategia(e, s, { ...lia, papel: "gestor" }, agora)).toThrow("Só o gestor");
  });
  it("aprovação preserva snapshot, mostra dica e agenda revisão sete dias depois", () => {
    const antes = memoriaInicial(), s = sugestao("treino", "objecao:1");
    const depois = aprovarEstrategia(antes, s, gestor, agora);
    expect(antes.decisoes).toEqual([]);
    expect(resumo(depois).sugeridas.some((x) => x.id === s.id)).toBe(false);
    expect(resumo(depois).aprovadas).toHaveLength(1);
    expect(new Date(depois.decisoes[0].estrategia.revisao_em).getTime() - new Date(agora).getTime()).toBe(7 * 86400000);
    expect(dicasParaUsuario(depois, lia).find((d) => d.tema === "objecao:1")?.texto).toContain("decidir junto");
    s.dica = "Mudança depois de aprovar";
    expect(depois.decisoes[0].estrategia.dica).not.toBe(s.dica);
    expect(resumirAprendizados(depois, gestor, "2026-12-30T18:30:00-03:00")!.aprovadas).toHaveLength(1);
  });
  it("resposta padrão só vale depois da aprovação e mantém data e autoria do gestor", () => {
    const antes = memoriaInicial(), s = sugestao("resposta_padrao"), pergunta = "Como funciona o acompanhamento depois que fecha?", ent = entender(pergunta, lia, base);
    expect(respostaPadraoPara(antes, pergunta, ent, lia)).toBeNull();
    expect(() => aprovarEstrategia(antes, s, gestor, agora, "   ")).toThrow("Escreva a resposta");
    const depois = aprovarEstrategia(antes, s, gestor, agora, "O acompanhamento segue a orientação aprovada pelo gestor.");
    expect(respostaPadraoPara(depois, pergunta, ent, lia)).toMatchObject({ texto: "O acompanhamento segue a orientação aprovada pelo gestor.", em: agora });
    expect(respostaPadraoPara(depois, "Como está o funil?", entender("Como está o funil?", gestor, base), gestor)).toBeNull();
  });
  it.each(["Você vai faturar 100 mil em um mês.", "Só hoje, últimas vagas.", "O investimento custa 30000 reais."])("resposta padrão não libera promessa, urgência falsa ou preço: %s", (texto) => {
    expect(() => aprovarEstrategia(memoriaInicial(), sugestao("resposta_padrao"), gestor, agora, texto)).toThrow(/Revise a resposta|Valores ficam para a call/);
  });
  it("texto de resposta e motivo são mascarados", () => {
    const e = memoriaInicial(), s = sugestao("resposta_padrao");
    const aprovada = aprovarEstrategia(e, s, gestor, agora, "Consulte teste@exemplo.com ou +55 (11) 99876-5432.");
    expect(aprovada.decisoes[0].resposta).not.toContain("teste@");
    expect(aprovada.decisoes[0].resposta).not.toContain("99876");
    const descartada = descartarEstrategia(e, s, gestor, agora, "CPF 123.456.789-00");
    expect(descartada.decisoes[0].motivo).toContain("[documento oculto]");
  });
  it("descartar exige motivo; restaurar estado anterior desfaz aprovação ou descarte", () => {
    const antes = memoriaInicial(), s = sugestao("atalho");
    expect(() => descartarEstrategia(antes, s, gestor, agora, "")).toThrow("motivo");
    const depois = descartarEstrategia(antes, s, gestor, agora, "A orientação precisa de revisão.");
    expect(resumo(depois).sugeridas.some((x) => x.id === s.id)).toBe(false);
    expect(resumo(depois).descartadas).toHaveLength(1);
    // O App conserva `antes` para Desfazer: as funções não o alteram.
    expect(resumo(antes).sugeridas.some((x) => x.id === s.id)).toBe(true);
    expect(antes.decisoes).toEqual([]);
  });
  it("coaching aprovado nunca vira dica, mesmo para sua SDR", () => {
    const e = memoriaInicial(), s = sugestao("coaching", "objecao:4");
    const aprovado = aprovarEstrategia(e, s, gestor, agora);
    expect(dicasParaUsuario(aprovado, lia)).toEqual([]);
    expect(dicasParaUsuario(aprovado, nina)).toEqual([]);
    expect(resumo(aprovado).aprovadas[0].estrategia.privado).toBe(true);
  });
  it("dicas públicas não carregam evidência, contagem por SDR nem metadados privados", () => {
    const e = aprovarEstrategia(memoriaInicial(), sugestao("treino", "objecao:1"), gestor, agora);
    for (const d of dicasParaUsuario(e, lia)) expect(Object.keys(d).sort()).toEqual(["em", "id", "tema", "texto"]);
    expect(JSON.stringify(dicasParaUsuario(e, lia))).not.toMatch(/Lia|Nina|perguntaram|porUsuario|privado/);
  });
  it("reiniciar recompõe histórico inicial sem decisões nem feedback da sessão", () => {
    const inicial = memoriaInicial(), s = sugestao("treino");
    const alterado = aprovarEstrategia(registrarPergunta(inicial, registro("sessao", "Quem eu chamo agora?")), s, gestor, agora);
    expect(alterado.historico).toHaveLength(61);
    expect(memoriaInicial()).toEqual(inicial);
    expect(memoriaInicial().decisoes).toEqual([]);
  });
});
