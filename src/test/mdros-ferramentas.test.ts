/** Números, escopo e estado vivo nas ferramentas do MDR OS. Autor: Pedro. */
import { describe, expect, it } from "vitest";
import { criarBase } from "../dados";
import { callsIniciais } from "../dados/calls";
import scriptsJson from "../dados/scripts.json";
import { EQUIPE, REGUA } from "../config";
import { cadenciasIniciais, definirCadencias } from "../regras/cadencias";
import { agenda } from "../regras/agenda";
import { passaFiltro } from "../regras/inbox";
import { alertasSemResposta } from "../regras/resposta5min";
import { filtrosIniciais, painel, parado, followups, pendenciasGestor, noPeriodo, inicioPeriodo } from "../regras/metricas";
import { aplicarEvento } from "../regras/motor";
import { filaDoDia, metasDoDia, mesmoDia, horarioDeResposta } from "../regras/prospeccao";
import { porOrigem } from "../regras/origem";
import { quentesDoInsta } from "../regras/quentes-insta";
import { segmentos } from "../regras/reativacao";
import { bibliotecaDeObjecoes, analisarCall } from "../regras/objecoes-calls";
import { desempenho } from "../regras/uso";
import type { Script } from "../regras/scripts";
import { executarFerramenta } from "../regras/mdros/ferramentas";
import { CATALOGO } from "../regras/mdros/entender";
import type { ContextoOS, Entendimento, EntidadesOS, Intencao, UsuarioOS } from "../regras/mdros/tipos";

const gestor = EQUIPE.find((p) => p.papel === "gestor")!;
const lia = EQUIPE.find((p) => p.id === "sdr-1")!;
const nina = EQUIPE.find((p) => p.id === "sdr-2")!;
const contexto = (): ContextoOS => ({ leads: criarBase(), scripts: structuredClone(scriptsJson) as Script[], calls: callsIniciais(), cadencias: cadenciasIniciais(), regua: structuredClone(REGUA) });
const entender = (intencao: Intencao, entidades: EntidadesOS = {}): Entendimento => ({ intencao, entidades, confianca: 1, alternativas: [] });
const consultar = (id: Intencao, ctx = contexto(), quem: UsuarioOS = gestor, entidades: EntidadesOS = {}) => executarFerramenta(entender(id, entidades), quem, ctx);

describe("MDR OS · números vêm das regras", () => {
  it("funil repete painel e não soma entradas de etapas como se fossem leads", () => {
    const c = contexto(), p = painel(c.leads, filtrosIniciais, c.regua, c.cadencias), r = consultar("funil", c);
    expect(r.total).toBe(p.base.length);
    expect(r.itens.map((i) => i.nome)).toEqual(p.funil.map((i) => i.nome));
    expect(r.itens[0].detalhe).toContain(`${p.funil[0].entraram} entraram`);
    expect(r.periodo).toBe("Últimos 30 dias");
  });
  it("alerta é exatamente o badge da Prospecção", () => {
    const c = contexto();
    expect(consultar("novos_sem_resposta", c).total).toBe(alertasSemResposta(c.leads, c.regua.agora).length);
  });
  it("novo na pergunta não exclui lead qualificado automaticamente pelo BANT", () => {
    const c = contexto(), n = alertasSemResposta(c.leads, c.regua.agora).length;
    expect(consultar("novos_sem_resposta", c, gestor, { etapa: "novo" }).total).toBe(n);
  });
  it("esperando resposta repete o filtro da caixa de conversas", () => {
    const c = contexto();
    expect(consultar("esperando_resposta", c).total).toBe(c.leads.filter((l) => passaFiltro(l, "responder", c.regua.agora)).length);
  });
  it("parados e pendências repetem as regras, com relógio explícito", () => {
    const c = contexto();
    expect(consultar("parados", c).total).toBe(c.leads.filter((l) => parado(l, c.regua)).length);
    expect(consultar("pendencias", c).total).toBe(pendenciasGestor(c.leads, c.regua).length);
  });
  it("origem usa porOrigem sobre a coorte, sem somar calls como leads", () => {
    const c = contexto(), p = painel(c.leads, filtrosIniciais, c.regua, c.cadencias);
    expect(consultar("origem", c).itens.map((i) => i.nome).sort()).toEqual(porOrigem(p.base).map((i) => i.origem).sort());
  });
  it("agenda repete a regra do dia e informa a janela futura da semana", () => {
    const c = contexto();
    expect(consultar("agenda", c).total).toBe(agenda(c.leads, "dia", c.regua.agora).length);
    expect(consultar("agenda", c, gestor, { periodo: "semana" }).total).toBe(agenda(c.leads, "semana", c.regua.agora).length);
    expect(consultar("agenda", c, gestor, { periodo: "30dias" }).status).toBe("esclarecer");
  });
  it("no-show usa a data da call, mesmo quando o lead é mais antigo", () => {
    const c = contexto();
    const l = c.leads.find((x) => x.calls.some((a) => a.status === "no_show"))!;
    l.created_at = "2025-01-01T10:00:00-03:00";
    l.calls = [{ ...l.calls[0], status: "no_show", inicio: c.regua.agora }];
    const n = c.leads.flatMap((x) => x.calls).filter((a) => a.status === "no_show" && noPeriodo(a.inicio, inicioPeriodo(c.regua.agora, "semana"), c.regua.agora)).length;
    expect(consultar("no_show", c, gestor, { periodo: "semana", etapa: "no-show" }).total).toBe(n);
  });
  it("perdas repete o painel; sem motivo não vira motivo inventado", () => {
    const c = contexto();
    expect(consultar("perdas", c).total).toBe(painel(c.leads, filtrosIniciais, c.regua).perdas.length);
  });
  it("biblioteca lê as calls importadas da sessão", () => {
    const c = contexto();
    c.calls.push(analisarCall("nova-os", "Fictícia", "Lead: Minha cidade é pequena.", "Perdida"));
    const r = consultar("objecoes_calls", c), lib = bibliotecaDeObjecoes(c.calls).filter((x) => x.calls > 0);
    expect(r.total).toBe(lib.length);
    expect(r.itens.find((x) => x.nome === "Minha cidade é pequena")?.detalhe).toContain(`${lib.find((x) => x.id === 11)!.calls} calls`);
  });
  it("objeção conhecida usa orientação da biblioteca; desconhecida pede esclarecimento", () => {
    expect(consultar("como_responder", contexto(), lia, { objecao_id: 1 }).resumo).toContain("Faz sentido decidir junto");
    expect(consultar("como_responder", contexto(), lia).status).toBe("esclarecer");
  });
  it("Instagram e base parada mantêm regras e opt-in", () => {
    const c = contexto();
    expect(consultar("quentes_insta", c).total).toBe(quentesDoInsta(c.leads, undefined, c.regua.agora).length);
    expect(consultar("base_parada", c).total).toBe(Object.values(segmentos(c.leads, c.regua.agora)).flat().filter((l) => l.opt_in).length);
  });
  it("desempenho não duplica versões e informa a amostra pequena", () => {
    const c = contexto(), r = consultar("scripts", c);
    expect(r.total).toBe(desempenho(c.leads, c.scripts, c.regua.agora).filter((x) => x.versao === null).length);
    expect(r.itens.some((x) => /amostra pequena/.test(x.detalhe))).toBe(true);
  });
  it("fila exige SDR para o gestor e é exatamente a fila pendente da Lia", () => {
    const c = contexto();
    expect(consultar("minha_fila", c).status).toBe("esclarecer");
    expect(consultar("minha_fila", c).acoes.map((a) => a.rotulo)).toEqual(["Lia", "Nina"]);
    const ls = c.leads.filter((l) => l.sdr_id === lia.id);
    const ids = filaDoDia(ls, c.scripts, c.regua.agora, c.regua, c.cadencias).filter((x) => !x.feito).map((x) => x.lead.id);
    expect(consultar("minha_fila", c, lia).itens.map((i) => i.lead_id)).toEqual(ids);
  });
  it("metas e follow-ups usam eventos e datas do dia", () => {
    const c = contexto(), ls = c.leads.filter((l) => l.sdr_id === lia.id);
    const m = metasDoDia(ls, lia.id, c.regua.agora, c.regua);
    expect(consultar("metas", c, lia).resumo).toContain(`Faltam ${m.primeiros.faltam} primeiros contatos e ${m.followups.faltam} follow-ups`);
    expect(consultar("followups", c, lia).total).toBe(ls.flatMap((l) => followups(l, c.regua)).filter((f) => f.devido && mesmoDia(f.em, c.regua.agora)).length);
  });
  it("lead usa ficha efetiva e horário só quando a regra tem amostra", () => {
    const c = contexto(), l = c.leads.find((x) => x.sdr_id === lia.id && horarioDeResposta(x))!;
    expect(consultar("horario", c, lia, { lead_id: l.id }).resumo).toContain(horarioDeResposta(l)!.ligar);
    expect(consultar("lead", c, lia, { lead_id: l.id }).resumo).toContain(l.nome);
    const novo = c.leads.find((x) => !horarioDeResposta(x))!;
    expect(consultar("horario", c, gestor, { lead_id: novo.id }).resumo).toMatch(/não há mensagens suficientes|não ser contatado/);
  });
  it("entidades de origem, SDR e etapa filtram dentro da ferramenta", () => {
    const c = contexto(), l = c.leads.find((x) => x.sdr_id === lia.id && parado(x, c.regua))!;
    const r = consultar("parados", c, gestor, { sdr_id: lia.id, origem: l.origem, etapa: l.etapa });
    expect(r.total).toBe(c.leads.filter((x) => x.sdr_id === lia.id && x.origem === l.origem && x.etapa === l.etapa && parado(x, c.regua)).length);
  });
});

describe("MDR OS · escopo e honestidade", () => {
  it.each(["funil", "sdr", "origem", "no_show", "perdas", "base_parada", "pendencias", "scripts", "aprendizados"] as Intencao[])("%s só está disponível para o gestor", (id) => {
    const r = consultar(id, contexto(), lia);
    expect(r.status).toBe("restrita");
    expect(r.resumo).toBe("Essa visão fica com o gestor. Quer ver os seus números?");
    expect(r.itens).toEqual([]);
  });
  it("gestor recebe orientação correta ao pedir uma visão individual", () => {
    for (const id of ["metas", "followups"] as Intencao[]) expect(consultar(id).resumo).toBe("Essa visão é individual da SDR. Selecione Lia ou Nina em Ver como.");
  });
  it("outra SDR nunca aparece na fila da Lia e filtro SDR não amplia acesso", () => {
    const c = contexto();
    for (const id of ["novos_sem_resposta", "esperando_resposta", "parados", "agenda", "quentes_insta", "minha_fila", "followups"] as Intencao[]) {
      const r = consultar(id, c, lia);
      expect(r.itens.every((i) => !i.lead_id || c.leads.find((l) => l.id === i.lead_id)?.sdr_id === lia.id)).toBe(true);
    }
    expect(consultar("parados", c, lia, { sdr_id: nina.id }).status).toBe("restrita");
  });
  it("lead alheio revela só a dona", () => {
    const c = contexto(), l = c.leads.find((x) => x.sdr_id === nina.id)!;
    for (const id of ["lead", "horario"] as Intencao[]) {
      const r = consultar(id, c, lia, { lead_id: l.id });
      expect(r.resumo).toBe("Esse lead é da Nina.");
      expect(r.itens).toEqual([]);
      expect(r.acoes).toEqual([]);
    }
  });
  it("não contatar não recebe sugestão de contato nem horário", () => {
    const c = contexto(), l = c.leads.find((x) => !x.primeiro_contato)!;
    l.nao_contatar = true;
    for (const id of ["minha_fila", "novos_sem_resposta", "esperando_resposta", "quentes_insta"] as Intencao[])
      expect(consultar(id, c, EQUIPE.find((s) => s.id === l.sdr_id)!).itens.some((i) => i.lead_id === l.id)).toBe(false);
    const r = consultar("horario", c, gestor, { lead_id: l.id });
    expect(r.resumo).toContain("Não há sugestão de ligação");
    expect(r.acoes).toEqual([]);
  });
  it("todas as ferramentas retiram telefone e e-mail da resposta", () => {
    const c = contexto();
    for (const x of CATALOGO) {
      const r = consultar(x.id, c, x.quem.includes("gestor") ? gestor : lia, { lead_id: c.leads.find((l) => l.sdr_id === lia.id)!.id, objecao_id: 1 });
      const texto = JSON.stringify(r);
      expect(texto).not.toMatch(/90000-|@example|telefone|whatsapp\":|email\":/i);
      expect(r.itens.every((i) => Object.keys(i).every((k) => ["nome", "detalhe", "lead_id"].includes(k)))).toBe(true);
    }
  });
  it("desconhecida vira lacuna honesta; empate vira escolha, confiança baixa não consulta", () => {
    const c = contexto();
    const r = executarFerramenta({ intencao: null, entidades: {}, confianca: 0, alternativas: [] }, lia, c);
    expect(r.resumo).toBe("Ainda não sei responder isso com os dados do CRM.");
    expect(r.status).toBe("lacuna");
    expect(r.perguntas).toHaveLength(3);
    expect(executarFerramenta({ ...entender("lead"), confianca: 0.5 }, gestor, c).status).toBe("lacuna");
    expect(executarFerramenta({ ...entender("lead"), alternativas: ["lead", "horario"] }, gestor, c).acoes).toHaveLength(2);
  });
  it("ajuda respeita o catálogo permitido; valores e link usam a configuração", () => {
    const c = contexto();
    expect(consultar("ajuda", c, lia).total).toBe(CATALOGO.filter((x) => x.quem.includes("sdr")).length);
    expect(consultar("valores", c, lia).resumo).toBe("Os valores a gente apresenta na call, com calma.");
    expect(consultar("link_formulario", c, lia).resumo).toContain("https://");
  });
  it("o estado muda ao vivo depois de uma mensagem da SDR", () => {
    const c = contexto(), antes = consultar("novos_sem_resposta", c).total!;
    const l = alertasSemResposta(c.leads, c.regua.agora)[0].lead;
    const novo = aplicarEvento(l, { id: "os-vivo", lead_id: l.id, tipo: "mensagem", em: c.regua.agora, canal: "whatsapp", direcao: "saida", autor: EQUIPE.find((p) => p.id === l.sdr_id)!, texto: "E aí, tudo bem?" });
    const depois = { ...c, leads: c.leads.map((x) => x.id === l.id ? novo : x) };
    expect(consultar("novos_sem_resposta", depois).total).toBe(antes - 1);
    expect(consultar("novos_sem_resposta", c).total).toBe(antes);
  });
  it("ferramentas não mutam contexto e usam cadências explícitas", () => {
    const c = contexto(), copia = structuredClone(c);
    definirCadencias([]);
    const r = consultar("minha_fila", c, lia);
    expect(r.itens.map((x) => x.lead_id)).toEqual(filaDoDia(c.leads.filter((l) => l.sdr_id === lia.id), c.scripts, c.regua.agora, c.regua, c.cadencias).filter((x) => !x.feito).map((x) => x.lead.id));
    expect(c).toEqual(copia);
    definirCadencias(cadenciasIniciais());
  });
});
