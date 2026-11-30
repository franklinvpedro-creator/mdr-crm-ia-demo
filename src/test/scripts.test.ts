/** Testes dos scripts: validação, variáveis, importação, aprovação e uso. Autor: Pedro. */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { criarBase } from "../dados";
import scriptsJson from "../dados/scripts.json";
import { respostas } from "../regras/inbox";
import {
  aprovar,
  arquivar,
  avisoLinguagem,
  cobertura,
  contextoDoLead,
  devolver,
  diffLinhas,
  editar,
  enviarParaValidacao,
  exportarJson,
  exportarMd,
  lerImportacao,
  preencher,
  rascunhoPlaybook,
  respostaParaObjecao,
  resumoImportacao,
  scriptDaEtapa,
  scriptsParaLead,
  validar,
  variaveisDoCorpo,
  CATEGORIAS,
  type Script,
} from "../regras/scripts";

const SCRIPTS = scriptsJson as Script[];
const base = criarBase();
const pegar = (id: string) => base.find((l) => l.id === id)!;
const s = (corpo: string, extra: Partial<Script> = {}): Script => ({
  id: "t",
  titulo: "Teste",
  categoria: "follow_up",
  canal: "mensagem",
  etapas: [],
  corpo,
  versao: 1,
  status: "rascunho",
  autor: "Lia Venturi",
  historico: [],
  tags: [],
  ...extra,
});
const regras = (corpo: string, extra: Partial<Script> = {}) => {
  const v = validar(s(corpo, extra));
  return {
    b: v.bloqueios.map((x) => x.regra),
    o: v.oportunidades.map((x) => x.regra),
    f: v.fortes.map((x) => x.regra),
    v,
  };
};

describe("Scripts: bloqueios", () => {
  it("barra promessa de renda, faturamento, resultado garantido e prazo de resultado", () => {
    for (const t of [
      "Você vai faturar 50 mil por mês.",
      "Resultado garantido em pouco tempo.",
      "Dobrar seu faturamento é simples.",
      "Em 90 dias você já estará com agenda cheia.",
      "Uma renda extra de R$ 10 mil.",
      "R$ 30 mil por mês no consultório.",
    ])
      expect(regras(t).b).toContain("promessa");
  });
  it("barra urgência falsa", () => {
    for (const t of ["Últimas vagas desta turma.", "Só hoje!", "Não perca essa chance.", "Restam 3 lugares."])
      expect(regras(t).b).toContain("urgencia");
  });
  it("barra variável desconhecida, dado pessoal e corpo vazio", () => {
    expect(regras("Oi, {{empresa}}! Tudo bem?").b).toContain("variavel");
    expect(regras("Me chama no +55 83 99876-5432").b).toContain("dado_pessoal");
    expect(regras("Manda para fulano@exemplo.com").b).toContain("dado_pessoal");
    expect(regras("   ").b).toEqual(["vazio"]);
  });
  it("cada achado traz o trecho que o justifica", () => {
    const { v } = regras("Oi! Você vai faturar 50 mil por mês, últimas vagas.");
    for (const a of v.bloqueios) expect(a.trecho.length).toBeGreaterThan(3);
    expect(v.bloqueios.find((x) => x.regra === "promessa")!.trecho).toMatch(/faturar 50 mil/);
  });
  it("não confunde valores na call com preço nem com promessa", () => {
    const r = regras("Os valores a gente apresenta na call, com calma. O que mais pesa pra você?");
    expect(r.b).toEqual([]);
    expect(r.o).not.toContain("preco");
  });
});

describe("Scripts: oportunidades", () => {
  it("abertura sem pergunta aberta de dor ou desejo", () => {
    expect(regras("Oi, {{nome}}! Sou a {{meu_nome}}, do MDR.", { categoria: "abertura" }).o).toContain("abertura_sem_dor");
    expect(regras("Oi! O que mais pesa na sua rotina hoje?", { categoria: "abertura" }).o).not.toContain("abertura_sem_dor");
  });
  it("mais de uma pergunta na mesma mensagem", () => {
    expect(regras("Como está a agenda? E quem decide com você?").o).toContain("duas_perguntas");
  });
  it("mensagem com mais de 500 caracteres", () => {
    expect(regras("Uma ideia de valor. ".repeat(30)).o).toContain("longa");
  });
  it("lista de entregáveis na abertura e preço citado", () => {
    expect(regras("Oi! Temos 12 módulos e bônus. O que você quer mudar?", { categoria: "abertura" }).o).toContain("entregaveis");
    expect(regras("O investimento é R$ 997, parcelas de 97.").o).toContain("preco");
  });
  it("agendamento que não chama quem decide junto", () => {
    expect(regras("Vamos marcar a call {{dia_call}} às {{hora_call}}?", { categoria: "qualificacao" }).o).toContain("sem_decisor");
    expect(regras("Vamos marcar a call {{dia_call}} às {{hora_call}} com {{decisor}}?", { categoria: "qualificacao" }).o).not.toContain("sem_decisor");
  });
  it("follow-up sem valor e último follow-up sem saída respeitosa", () => {
    expect(regras("e aí?").o).toContain("followup_sem_valor");
    expect(regras("{{nome}}, ainda tem interesse em conversar comigo?", { dia: 14 }).o).toContain("sem_saida");
    expect(regras("Vou encerrar por aqui. Se fizer sentido, é só me chamar.", { dia: 14 }).o).not.toContain("sem_saida");
  });
  it("caixa-alta e excesso de emoji ou exclamação", () => {
    expect(regras("OPORTUNIDADE ÚNICA PARA VOCÊ").o).toContain("tom");
    expect(regras("Oi!!! Tudo bem? 🎉🎉🎉🎉").o).toContain("tom");
    expect(regras("Oi, aqui é do MDR. Viu o BANT?").o).not.toContain("tom");
  });
});

describe("Scripts: pontos fortes", () => {
  it("dor e desejo, ficha, decisor e próximo passo com dia e hora", () => {
    const r = regras(
      "{{nome}}, o que mais pesa na sua rotina de {{especialidade}}? Consegue trazer {{decisor}} pra call de {{dia_call}} às {{hora_call}}?",
      { categoria: "abertura" },
    );
    expect(r.f).toEqual(expect.arrayContaining(["dor_desejo", "ficha", "decisor", "proximo_passo"]));
  });
});

describe("Scripts: variáveis e preenchimento", () => {
  it("lista as variáveis do corpo sem repetir", () => {
    expect(variaveisDoCorpo("{{nome}} {{ dor }} {{nome}}")).toEqual(["nome", "dor"]);
  });
  it("preenche com o lead e a ficha da IA; o que falta continua marcado", () => {
    const amelia = pegar("L-0001");
    const ctx = contextoDoLead(amelia);
    expect(ctx.nome).toBe("Amélia");
    expect(ctx.meu_nome).toBe("Nina");
    const r = preencher("Oi, {{nome}}! Sou a {{meu_nome}}. {{dia_call}}?", ctx);
    expect(r.texto).toMatch(/^Oi, Amélia! Sou a Nina\./);
    expect(r.faltando).toEqual(ctx.dia_call ? [] : ["dia_call"]);
  });
  it("dia e hora vêm da próxima call agendada", () => {
    const comCall = base.find((l) => l.calls.some((c) => c.status === "agendada" && new Date(c.inicio) > new Date("2026-11-12T18:30:00-03:00")));
    expect(comCall).toBeTruthy();
    const ctx = contextoDoLead(comCall!);
    expect(ctx.dia_call).toBeTruthy();
    expect(ctx.hora_call).toMatch(/\d/);
  });
});

describe("Scripts: importação", () => {
  const md = readFileSync(resolve("docs/exemplos/scripts-exemplo.md"), "utf8");
  it("lê vários scripts de um .md com cabeçalho de campos", () => {
    const lidos = lerImportacao(md, "scripts-exemplo.md");
    expect(lidos.length).toBeGreaterThanOrEqual(3);
    expect(lidos.every((l) => l.script.status === "em_validacao")).toBe(true);
    expect(resumoImportacao(lidos)).toMatch(/scripts lidos, \d+ com pendência/);
    const promessa = lidos.find((l) => /resultado/i.test(l.script.titulo))!;
    expect(promessa.pendencias.join()).toMatch(/Promessa/);
  });
  it("lê .txt no mesmo formato e .json com lista", () => {
    expect(lerImportacao("---\ntitulo: A\ncategoria: Follow-up\n---\nUma ideia: {{nome}}, separei um caso.", "a.txt")[0].script.categoria).toBe("follow_up");
    const json = JSON.stringify({ scripts: [{ titulo: "B", categoria: "no_show", corpo: "Oi, {{nome}}" }] });
    const r = lerImportacao(json, "b.json");
    expect(r[0].script.categoria).toBe("no_show");
    expect(r[0].script.status).toBe("em_validacao");
  });
  it("aponta pendência de campo e texto colado sem cabeçalho", () => {
    const r = lerImportacao("Oi, tudo bem? O que mais pesa na sua rotina?");
    expect(r).toHaveLength(1);
    expect(r[0].pendencias).toContain("Sem título");
    expect(lerImportacao("---\ntitulo: X\ncategoria: inventada\n---\ntexto")[0].pendencias[0]).toMatch(/Categoria desconhecida/);
  });
  it("todos os exemplos do modelo para a liderança passam na validação", () => {
    const doc = readFileSync(resolve("docs/MODELO-SCRIPTS.md"), "utf8");
    const blocos = [...doc.matchAll(/```\n(---[\s\S]*?)```/g)].map((m) => m[1]);
    const lidos = blocos.flatMap((b) => lerImportacao(b, "modelo.md"));
    expect(lidos.length).toBeGreaterThanOrEqual(11);
    for (const l of lidos) expect(l.pendencias, l.script.titulo).toEqual([]);
    expect(new Set(lidos.map((l) => l.script.categoria)).size).toBe(CATEGORIAS.length);
  });
  it("JSON inválido dá erro claro", () => {
    expect(() => lerImportacao("[{", "x.json")).toThrow(/JSON inválido/);
  });
  it("exporta e relê sem perder scripts", () => {
    const ok = SCRIPTS.filter((x) => x.status === "aprovado");
    expect(lerImportacao(exportarMd(ok), "b.md")).toHaveLength(ok.length);
    expect(lerImportacao(exportarJson(ok), "b.json")).toHaveLength(ok.length);
  });
});

describe("Scripts: aprovação e versões", () => {
  const rascunho = s("{{nome}}, separei uma ideia pra sua rotina de {{especialidade}}. Faz sentido?");
  it("rascunho → em validação → aprovado, só pelo gestor e sem bloqueio", () => {
    const v = enviarParaValidacao(rascunho);
    expect(v.status).toBe("em_validacao");
    expect(() => aprovar(v, "sdr", "Lia Venturi")).toThrow(/gestor/);
    const a = aprovar(v, "gestor", "Caio Alvor", undefined, "Pode usar.");
    expect(a.status).toBe("aprovado");
    expect(a.aprovado_por).toBe("Caio Alvor");
    expect(a.comentarios?.[0].texto).toBe("Pode usar.");
    expect(() => aprovar(rascunho, "gestor", "Caio Alvor")).toThrow(/validação/);
  });
  it("bloqueio impede aprovar", () => {
    const barrado = enviarParaValidacao(s("Você vai faturar 50 mil por mês."));
    expect(() => aprovar(barrado, "gestor", "Caio Alvor")).toThrow(/bloqueio/);
  });
  it("nova versão de script aprovado volta para validação e a anterior segue em uso", () => {
    const a = aprovar(enviarParaValidacao(rascunho), "gestor", "Caio Alvor");
    const e = editar(a, { corpo: a.corpo + "\nPosso te mandar?" }, "Lia Venturi");
    expect(e.status).toBe("aprovado");
    expect(e.corpo).toBe(a.corpo);
    expect(e.proposta?.versao).toBe(2);
    const ev = enviarParaValidacao(e);
    expect(ev.proposta?.status).toBe("em_validacao");
    const nova = aprovar(ev, "gestor", "Caio Alvor");
    expect(nova.versao).toBe(2);
    expect(nova.corpo).toMatch(/Posso te mandar/);
    expect(nova.proposta).toBeUndefined();
    expect(nova.historico.map((h) => h.versao)).toEqual([1, 2]);
  });
  it("gestor devolve com comentário e arquiva", () => {
    const v = enviarParaValidacao(rascunho);
    const d = devolver(v, "gestor", "Caio Alvor", "Troque a pergunta final.");
    expect(d.status).toBe("rascunho");
    expect(d.comentarios?.at(-1)?.versao).toBe(1);
    expect(arquivar(d, "gestor").status).toBe("arquivado");
    expect(() => arquivar(d, "sdr")).toThrow();
  });
  it("diferença simples por linha", () => {
    expect(diffLinhas("a\nb\nc", "a\nx\nc")).toEqual([
      { tipo: "igual", texto: "a" },
      { tipo: "menos", texto: "b" },
      { tipo: "mais", texto: "x" },
      { tipo: "igual", texto: "c" },
    ]);
  });
});

describe("Scripts: base de exemplo", () => {
  it("nenhum script aprovado fere as regras", () => {
    for (const x of SCRIPTS.filter((y) => y.status === "aprovado")) {
      expect(validar(x).bloqueios, x.id).toEqual([]);
      expect(avisoLinguagem(x.corpo), x.id).toEqual([]);
    }
  });
  it("tem a maioria aprovada, dois em validação (promessa e duas perguntas) e um arquivado com versão anterior", () => {
    const st = (x: string) => SCRIPTS.filter((y) => y.status === x);
    expect(st("aprovado").length).toBeGreaterThanOrEqual(16);
    expect(st("em_validacao")).toHaveLength(2);
    expect(validar(st("em_validacao")[0]).bloqueios.map((b) => b.regra)).toContain("promessa");
    expect(validar(st("em_validacao")[1]).oportunidades.map((b) => b.regra)).toContain("duas_perguntas");
    expect(st("arquivado")).toHaveLength(1);
    expect(st("arquivado")[0].historico.length).toBeGreaterThanOrEqual(2);
  });
  it("aprovados abrem por dor e desejo quando são abertura", () => {
    for (const x of SCRIPTS.filter((y) => y.status === "aprovado" && y.categoria === "abertura"))
      expect(validar(x).oportunidades.map((o) => o.regra), x.id).not.toContain("abertura_sem_dor");
  });
  it("cobertura mostra lacunas de etapa e de objeção", () => {
    const c = cobertura(SCRIPTS);
    expect(c.matriz[0].celulas).toHaveLength(CATEGORIAS.length);
    const textos = c.lacunas.map((l) => l.texto);
    expect(textos).toContain("Objeção “cidade pequena” sem resposta aprovada");
    expect(textos.some((t) => /Pós-call/.test(t))).toBe(true);
    expect(textos.some((t) => /No-show/.test(t))).toBe(false);
  });
  it("sugere só aprovados, primeiro os do próximo passo; não contatar não recebe script", () => {
    const l = pegar("L-0012");
    const op = scriptsParaLead(SCRIPTS, l, "responder");
    expect(op.every((o) => o.script.status === "aprovado")).toBe(true);
    expect(scriptsParaLead(SCRIPTS, pegar("L-0008"), "responder")).toEqual([]);
    const fu = scriptDaEtapa(SCRIPTS, l, "followup", 3);
    expect(fu?.script.id).toBe("s-followup-d3");
  });
  it("objeção pendente na ficha encontra a resposta aprovada", () => {
    const com = base.map((l) => respostaParaObjecao(SCRIPTS, l)).filter(Boolean);
    for (const r of com) expect(r!.script.status).toBe("aprovado");
  });
  it("rascunho do playbook nasce rascunho e passa nas travas", () => {
    for (const c of CATEGORIAS) {
      const r = rascunhoPlaybook(c.id, "Caio Alvor");
      expect(r.status).toBe("rascunho");
      expect(validar(r).bloqueios).toEqual([]);
    }
  });
  it("nenhuma sugestão tem promessa nem urgência", () => {
    for (const l of base) for (const t of respostas(l)) expect(avisoLinguagem(t), t).toEqual([]);
  });
});
