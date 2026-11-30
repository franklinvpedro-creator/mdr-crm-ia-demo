import { describe, expect, it } from "vitest";
import { criarBase } from "../dados";
import { REGUA, nomeEtapa } from "../config";
import { aplicarEvento } from "../regras/motor";
import type { Evento, Lead } from "../modelo";
import {
  aguardando,
  checklist,
  contexto,
  espera,
  evidencias,
  nivelEspera,
  ordenar,
  passaFiltro,
  exigeRequalificacao,
  previa,
  proximaData,
  sugestaoVencida,
  proximoPasso,
  respostas,
  trilha,
} from "../regras/inbox";

const base = criarBase();
const pegar = (id: string) => base.find((l) => l.id === id)!;

describe("Conversas · espera e prioridade", () => {
  it("mede a espera desde a primeira mensagem sem resposta", () => {
    expect(espera(pegar("L-0012"))).toBe(3);
    expect(espera(pegar("L-0005"))).toBe(9);
    expect(espera(pegar("L-0021"))).toBe(22);
  });
  it("classifica a espera em verde, âmbar e vermelho", () => {
    expect(nivelEspera(3)).toBe("ok");
    expect(nivelEspera(9)).toBe("atencao");
    expect(nivelEspera(22)).toBe("critico");
  });
  it("resposta da SDR zera a espera", () => {
    const l = pegar("L-0012");
    const resposta: Evento = {
      id: "teste-resposta",
      lead_id: l.id,
      tipo: "mensagem",
      em: REGUA.agora,
      canal: "whatsapp",
      direcao: "saida",
      autor: { id: l.sdr_id, nome: "SDR", papel: "sdr" },
      texto: "Pode sim!",
    };
    const depois = aplicarEvento(l, resposta);
    expect(aguardando(depois)).toHaveLength(0);
    expect(espera(depois)).toBeNull();
  });
  it("não contatar nunca aparece como esperando resposta", () => {
    for (const l of base.filter((x) => x.nao_contatar)) {
      expect(espera(l)).toBeNull();
      expect(respostas(l)).toHaveLength(0);
      expect(proximoPasso(l).acao).toBe("nenhuma");
    }
  });
  it("prioridade põe quem espera resposta no topo, o mais antigo primeiro (reunião de 13/11)", () => {
    const lista = ordenar(base, "prioridade");
    const primeiraSemEspera = lista.findIndex((l) => espera(l) === null);
    const esperando = lista.slice(0, primeiraSemEspera).map((l) => espera(l)!);
    expect(esperando.length).toBeGreaterThan(3);
    expect(esperando).toEqual([...esperando].sort((a, b) => b - a));
    expect(lista.slice(primeiraSemEspera).every((l) => espera(l) === null)).toBe(true);
  });
  it("filtro Responder agora traz só conversas com mensagem do lead pendente", () => {
    const r = base.filter((l) => passaFiltro(l, "responder"));
    expect(r.length).toBeGreaterThan(3);
    expect(r.every((l) => aguardando(l).length > 0)).toBe(true);
  });
  it("filtro de sugestões traz quem tem sugestão ou revisão da IA", () => {
    expect(
      base.filter((l) => passaFiltro(l, "ia")).every((l) => l.sugestao || l.revisao),
    ).toBe(true);
  });
});

describe("Conversas · prévia, contexto e trilha", () => {
  it("prévia mostra áudio e ligação com ícone próprio", () => {
    const kiara = pegar("L-0011");
    expect(previa(kiara).tipo).toBe("audio");
    expect(previa(pegar("L-0013")).tipo).toBe("sistema");
  });
  it("lead do banco que voltou a falar entra em Responder agora", () => {
    const elisa = pegar("L-0005");
    expect(elisa.etapa).toBe("banco");
    expect(passaFiltro(elisa, "responder")).toBe(true);
    // A mensagem nova cita o marido: a primeira sugestão já chama os dois.
    expect(respostas(elisa)[0]).toMatch(/você e seu marido/);
    expect(respostas(elisa).some((r) => /O que mudou/.test(r))).toBe(true);
  });
  it("trilha marca a etapa atual e as anteriores", () => {
    const l = pegar("L-0002");
    const t = trilha(l);
    const atual = t.findIndex((s) => s.estado === "atual");
    expect(t[atual].id).toBe(l.etapa);
    expect(t.slice(0, atual).every((s) => s.estado === "feito")).toBe(true);
  });
  it("contexto aponta call para marcar antes de qualquer outra coisa", () => {
    for (const l of base.filter((x) =>
      x.calls.some((c) => c.status === "agendada" && Date.parse(c.inicio) <= Date.parse(REGUA.agora)),
    ))
      expect(contexto(l)?.texto).toMatch(/^Marcar call/);
  });
});

describe("Conversas · copiloto", () => {
  it("toda evidência aponta para uma mensagem que contém o trecho", () => {
    for (const l of base) {
      for (const [id, itens] of evidencias(l)) {
        const ev = l.eventos.find((e) => e.id === id)!;
        for (const it of itens) expect(ev.texto).toContain(it.trecho);
      }
    }
  });
  it("respostas sugeridas: no máximo 3, sem promessa de renda", () => {
    for (const l of base) {
      const r = respostas(l);
      expect(r.length).toBeLessThanOrEqual(3);
      for (const t of r) expect(t).not.toMatch(/garant|fature|100 mil|milh/i);
    }
  });
  it("respostas leem a última mensagem: dia proposto e decisor junto", () => {
    const luan = pegar("L-0012");
    const r = respostas(luan);
    expect(r[0]).toMatch(/^Combinado! Quinta à tarde funciona/);
    expect(r[0]).toMatch(/vocês dois/);
    // Não oferece outro dia depois de ele propor quinta.
    expect(r.some((t) => /Tenho amanhã/.test(t))).toBe(false);
    expect(proximoPasso(luan).detalhe).toMatch(/quinta à tarde/);
  });
  it("depois de responder, o passo segue o que o lead pediu, não a sugestão antiga", () => {
    const luan = pegar("L-0012");
    const resposta: Evento = {
      id: "t-luan-resp",
      lead_id: luan.id,
      tipo: "mensagem",
      em: REGUA.agora,
      canal: "whatsapp",
      direcao: "saida",
      autor: { id: "sdr-2", nome: "Nina Valença", papel: "sdr" },
      texto: "Combinado! Quinta à tarde funciona.",
    };
    const depois = aplicarEvento(luan, resposta);
    expect(espera(depois)).toBeNull();
    expect(depois.sugestao?.etapa).toBe("perdido");
    const p = proximoPasso(depois);
    expect(p.acao).toBe("agendar");
    expect(p.detalhe).toMatch(/quinta à tarde/);
  });
  it("sugestão lida antes da última mensagem do lead nunca vira o próximo passo", () => {
    for (const l of base.filter((x) => x.sugestao && x.analise)) {
      const novas = l.eventos.some(
        (e) => e.autor.papel === "lead" && Date.parse(e.em) > Date.parse(l.analise!.analisado_em),
      );
      if (novas) expect(proximoPasso(l).acao).not.toBe("aceitar");
    }
  });
  it("sugestão de desqualificar sem requalificação pede a requalificação primeiro", () => {
    for (const l of base.filter((x) => x.sugestao?.etapa === "desqualificado" && !x.requalificado)) {
      expect(exigeRequalificacao(l)).toBe(true);
      const sdr = l.eventos.find((e) => e.autor.papel === "sdr")!.autor;
      const respondido = espera(l) === null
        ? l
        : aplicarEvento(l, {
            id: "t-" + l.id,
            lead_id: l.id,
            tipo: "mensagem",
            em: REGUA.agora,
            canal: "whatsapp",
            direcao: "saida",
            autor: sdr,
            texto: "Me conta mais sobre isso?",
          });
      if (!sugestaoVencida(respondido)) expect(proximoPasso(respondido).acao).toBe("requalificar");
    }
  });
  it("sugestão fica vencida quando a etapa muda depois da leitura", () => {
    const cecilia = pegar("L-0003");
    const sdr = cecilia.eventos.find((e) => e.autor.papel === "sdr")!.autor;
    let l = aplicarEvento(cecilia, {
      id: "t-req", lead_id: cecilia.id, tipo: "requalificacao", em: REGUA.agora, canal: "whatsapp",
      direcao: "interno", autor: sdr, texto: "Explorei urgência e recursos.",
    });
    expect(sugestaoVencida(l)).toBe(false);
    l = aplicarEvento(l, {
      id: "t-ag", lead_id: cecilia.id, tipo: "agenda", em: REGUA.agora, canal: "agenda", direcao: "interno",
      autor: sdr, texto: "Call criada.",
      payload: { call_id: "t-call", inicio: "2026-11-13T10:00:00-03:00", decisor_confirmado: false, motivo: "x" },
    });
    expect(l.etapa).toBe("agendado");
    expect(sugestaoVencida(l)).toBe(true);
    expect(proximoPasso(l).acao).not.toBe("aceitar");
  });
  it("chip de contexto não repete o nome da etapa", () => {
    for (const l of base) {
      const c = contexto(l);
      if (c) expect(c.texto).not.toBe(l.etapa === "banco" ? "No banco" : nomeEtapa(l.etapa));
    }
  });
  it("prévia e chips não usam ponto médio como separador", () => {
    for (const l of base) {
      expect(previa(l).texto).not.toMatch(/ · /);
      expect(contexto(l)?.texto || "").not.toMatch(/ · /);
    }
  });
  it("dia pedido vira data e hora para a agenda", () => {
    // Relógio: quinta, 12/11, 18:30. "Quinta à tarde" é a próxima quinta.
    expect(proximaData("quinta à tarde", "15h", REGUA.agora)).toBe("2026-11-19T15:00");
    expect(proximaData("segunda de manhã", "10h", REGUA.agora)).toBe("2026-11-16T10:00");
    expect(proximaData("sexta", "15h", REGUA.agora)).toBe("2026-11-13T15:00");
  });
  it("call com decisores confirmados não pede decisor de novo", () => {
    const luan = pegar("L-0012");
    const sdr = luan.eventos.find((e) => e.autor.papel === "sdr")!.autor;
    const l = aplicarEvento(luan, {
      id: "t-ag-luan", lead_id: luan.id, tipo: "agenda", em: REGUA.agora, canal: "agenda", direcao: "interno",
      autor: sdr, texto: "Call criada.",
      payload: {
        call_id: "t-call-luan", inicio: "2026-11-19T15:00:00-03:00", decisor_confirmado: true,
        motivo: "Luan e o sócio na quinta.", retomada_manual: true,
      },
    });
    expect(l.etapa).toBe("agendado");
    expect(proximoPasso(l).acao).not.toBe("confirmar_decisor");
    expect(respostas(l).some((t) => /trazer/i.test(t))).toBe(false);
  });
  it("respostas não perguntam o que o lead acabou de dizer", () => {
    const ravi = pegar("L-0021");
    const r = respostas(ravi);
    expect(r[0]).toMatch(/call/);
    expect(r.some((t) => /Quando faria sentido/.test(t))).toBe(false);
    expect(r.some((t) => /O que mais pesa/.test(t))).toBe(false);
  });
  it("checklist separa pontos fortes de oportunidades", () => {
    const l = pegar("L-0003");
    const c = checklist(l);
    expect(c.fortes.every((x) => x.resultado === "fez")).toBe(true);
    expect(c.oportunidades.every((x) => x.resultado !== "fez")).toBe(true);
    expect(c.oportunidades.length).toBeGreaterThan(0);
  });
  it("próximo passo sempre tem título e, quando há ação, um rótulo", () => {
    for (const l of base as Lead[]) {
      const p = proximoPasso(l);
      expect(p.titulo.length).toBeGreaterThan(3);
      if (!["nenhuma", "retomar"].includes(p.acao)) expect(p.rotulo).not.toBe("");
    }
  });
});
