import { describe, it, expect } from "vitest";
import {
  aplicarEvento,
  iniciarLead,
  dentroDoCriterio,
  fatosEfetivos,
  precisaAnalisar,
} from "../regras/motor";
import { REGUA } from "../config";
import type { SeedLead, Evento, Lead, Analise } from "../modelo";
import { sementes, criarBase } from "../dados";
import {
  painel,
  filtrosIniciais,
  pendenciasGestor,
  semaforo,
  mediana,
  followups,
} from "../regras/metricas";
const seed = sementes[0];
let n = 0;
const e = (
  tipo: Evento["tipo"],
  payload: any = {},
  papel: Evento["autor"]["papel"] = "sistema",
  em = "2026-11-12T17:00:00-03:00",
): Evento => ({
  id: "teste-" + ++n,
  lead_id: seed.id,
  tipo,
  em,
  canal: "sistema",
  direcao: "interno",
  autor: { id: "sdr-1", nome: "SDR fictícia", papel },
  texto: "Evidência fictícia do lead.",
  payload,
});
const novo = () => iniciarLead(seed);
const aplicar = (
  l: Lead,
  t: Evento["tipo"],
  p: any = {},
  papel: Evento["autor"]["papel"] = "sistema",
) => aplicarEvento(l, e(t, p, papel));
const analise = (etapa: string, extra: any = {}): Analise => ({
  ...structuredClone(
    seed.eventos.find((x) => x.tipo === "analise")!.payload!.analise,
  ),
  lead_id: seed.id,
  sugestao: {
    etapa,
    motivo: "Evidência fictícia do lead.",
    confianca: 0.9,
    motivo_perda: null,
    data_retorno: null,
    trecho: "Evidência fictícia do lead.",
    ...extra,
  },
});
const sugerir = (etapa: string, extra: any = {}) => {
  let l = novo();
  l = aplicar(l, "entrada");
  l = aplicarEvento(l, { ...e("mensagem", {}, "lead"), direcao: "entrada" });
  return aplicar(l, "analise", { analise: analise(etapa, extra) });
};
describe("Tabela 3.2: cada gatilho", () => {
  it.each([
    "Formulário",
    "Direct com BANT",
    "Indicação",
    "WhatsApp desconhecido",
  ])("entrada %s cria Novo", (origem) => {
    const l = aplicarEvento(iniciarLead({ ...seed, origem }), e("entrada"));
    expect(l.etapa).toBe("novo");
    expect(l.historico[0].de).toBeNull();
  });
  it.each(["mensagem", "ligacao"] as const)(
    "primeiro contato por %s grava hora",
    (tipo) => {
      const ev = { ...e(tipo, {}, "sdr"), direcao: "saida" as const };
      const l = aplicarEvento(novo(), ev);
      expect(l.etapa).toBe("contatado");
      expect(l.primeiro_contato).toBe(ev.em);
    },
  );
  it("resposta do lead depois do contato", () => {
    let l = aplicarEvento(novo(), {
      ...e("mensagem", {}, "sdr"),
      direcao: "saida",
    });
    l = aplicarEvento(l, { ...e("audio", {}, "lead"), direcao: "entrada" });
    expect(l.etapa).toBe("respondido");
  });
  it("BANT dentro do critério qualifica", () => {
    const f = seed.eventos.find((x) => x.tipo === "bant")!.payload!.formulario;
    expect(aplicar(novo(), "bant", { formulario: f }).etapa).toBe(
      "qualificacao",
    );
  });
  it("critério na conversa exige aprovação", () => {
    const l = sugerir("qualificacao");
    expect(l.etapa).toBe("novo");
    expect(aplicar(l, "aceitar_sugestao", {}, "sdr").etapa).toBe(
      "qualificacao",
    );
  });
  it("agenda move para Agendado", () =>
    expect(
      aplicar(novo(), "agenda", {
        call_id: "c1",
        inicio: "2026-11-13T10:00:00-03:00",
      }).etapa,
    ).toBe("agendado"));
  it.each(["realizada", "no_show"])("SDR marca %s após horário", (status) => {
    const l = {
      ...novo(),
      etapa: "agendado" as const,
      calls: [
        {
          id: "c1",
          inicio: "2026-11-11T10:00:00-03:00",
          criada_em: seed.created_at,
          status: "agendada" as const,
          closer: "Demo",
          decisor_confirmado: false,
        },
      ],
    };
    expect(
      aplicar(l, "marcar_call", { call_id: "c1", status }, "sdr").etapa,
    ).toBe(status === "realizada" ? "call_feita" : "no-show");
  });
  it("pagamento ou sinal com call vira venda", () => {
    const l = {
      ...novo(),
      calls: [
        {
          id: "c1",
          inicio: seed.created_at,
          criada_em: seed.created_at,
          status: "realizada" as const,
          closer: "Demo",
          decisor_confirmado: true,
        },
      ],
    };
    expect(
      aplicar(l, "pagamento", {
        call_id: "c1",
        valor: 1000,
        pagamento_id: "p1",
      }).etapa,
    ).toBe("vendido");
  });
  it("perda por IA pede confirmação e motivo fechado", () => {
    const l = sugerir("perdido", { motivo_perda: "cônjuge ou sócio" });
    expect(l.etapa).toBe("novo");
    expect(aplicar(l, "aceitar_sugestao", {}, "sdr").motivo_perda).toBe(
      "cônjuge ou sócio",
    );
  });
  it("desqualificação após requalificação e confirmação", () => {
    let l = sugerir("desqualificado");
    expect(() => aplicar(l, "aceitar_sugestao", {}, "sdr")).toThrow(
      /requalificação/,
    );
    l = aplicar(l, "requalificacao", {}, "sdr");
    expect(aplicar(l, "aceitar_sugestao", {}, "sdr").etapa).toBe(
      "desqualificado",
    );
  });
  it("agora não exige data futura", () => {
    const l = sugerir("agora_nao", {
      data_retorno: "2027-03-01T10:00:00-03:00",
    });
    expect(aplicar(l, "aceitar_sugestao", {}, "sdr").data_retorno).toContain(
      "2027-03",
    );
    expect(() =>
      aplicar(sugerir("agora_nao"), "aceitar_sugestao", {}, "sdr"),
    ).toThrow(/data futura/);
  });
  it("D14 sem resposta vai ao Banco", () =>
    expect(
      aplicar(novo(), "cadencia", { dia: 14, sem_resposta: true }).etapa,
    ).toBe("banco"));
  it("pare trava imediatamente e impede disparo", () => {
    const l = aplicarEvento(novo(), {
      ...e("audio", { opt_out: true }, "lead"),
      direcao: "entrada",
    });
    expect(l.etapa).toBe("nao_contatar");
    expect(() =>
      aplicarEvento(l, { ...e("mensagem", {}, "sdr"), direcao: "saida" }),
    ).toThrow(/bloqueado/);
    expect(followups(l)).toEqual([]);
  });
});
describe("Travas 3.3 e integridade", () => {
  it("closer não opera", () =>
    expect(() =>
      aplicar(novo(), "mover_sdr", { etapa: "vendido", motivo: "x" }, "closer"),
    ).toThrow(/SDR/));
  it("gestor não marca uma call", () =>
    expect(() => aplicar(novo(), "marcar_call", {}, "gestor")).toThrow(/SDR/));
  it("retrocesso automático não acontece", () => {
    const l = {
      ...novo(),
      etapa: "call_feita" as const,
      historico: [
        {
          id: "h",
          de: "agendado" as const,
          para: "call_feita" as const,
          em: seed.created_at,
          quem: "SDR",
          ator: "sdr" as const,
          motivo: "Call realizada",
          evento_id: "orig",
        },
      ],
    };
    expect(
      aplicarEvento(l, { ...e("mensagem", {}, "sdr"), direcao: "saida" }).etapa,
    ).toBe("call_feita");
  });
  it("retrocesso manual exige motivo e guarda histórico", () => {
    const l = {
      ...novo(),
      etapa: "respondido" as const,
      historico: [
        {
          id: "h",
          de: "contatado" as const,
          para: "respondido" as const,
          em: seed.created_at,
          quem: "Sistema",
          ator: "sistema" as const,
          motivo: "Resposta",
          evento_id: "orig",
        },
      ],
    };
    expect(() =>
      aplicar(l, "mover_sdr", { etapa: "contatado" }, "sdr"),
    ).toThrow(/motivo/);
    const out = aplicar(
      l,
      "mover_sdr",
      { etapa: "contatado", motivo: "SDR corrigiu classificação" },
      "sdr",
    );
    expect(out.historico.at(-1)).toMatchObject({
      de: "respondido",
      para: "contatado",
      ator: "sdr",
      motivo: "SDR corrigiu classificação",
    });
  });
  it("confiança abaixo de 0,7 vira revisão, não botão de sugestão", () => {
    const l = sugerir("qualificacao", { confianca: 0.69 });
    expect(l.sugestao).toBeNull();
    expect(l.revisao).not.toBeNull();
  });
  it("confiança no limite é aceita", () =>
    expect(
      sugerir("qualificacao", { confianca: 0.7 }).sugestao,
    ).not.toBeNull());
  it("trecho inventado não passa", () =>
    expect(
      sugerir("qualificacao", { trecho: "Não existe na conversa" }).sugestao,
    ).toBeNull());
  it("sugestão em aberto por 24h vai para gestor", () => {
    const l = sugerir("qualificacao");
    l.sugestao!.em = "2026-11-11T15:00:00-03:00";
    expect(pendenciasGestor([l])).toHaveLength(1);
  });
  it("call passada sem marcação após 18h vai ao gestor", () => {
    const l = {
      ...novo(),
      calls: [
        {
          id: "c1",
          inicio: "2026-11-12T10:00:00-03:00",
          criada_em: seed.created_at,
          status: "agendada" as const,
          closer: "Demo",
          decisor_confirmado: false,
        },
      ],
    };
    expect(pendenciasGestor([l])).toHaveLength(1);
    expect(
      pendenciasGestor([l], { ...REGUA, agora: "2026-11-12T17:00:00-03:00" }),
    ).toHaveLength(0);
  });
  it("edição manual prevalece após nova IA", () => {
    let l = sugerir("qualificacao");
    l = aplicar(
      l,
      "edicao_sdr",
      { campo: "fatos.cidade", valor: "Cidade Corrigida" },
      "sdr",
    );
    l = aplicar(l, "analise", { analise: analise("qualificacao") });
    expect(fatosEfetivos(l)!.cidade).toBe("Cidade Corrigida");
    expect(l.edicoes["fatos.cidade"].autor).toBe("SDR fictícia");
  });
  it("BANT fora do critério permanece na etapa", () => {
    const f = {
      ...seed.eventos.find((x) => x.tipo === "bant")!.payload!.formulario,
      prazo: "Nos próximos 3 meses",
    };
    const l = aplicar(novo(), "bant", { formulario: f });
    expect(l.etapa).toBe("novo");
    expect(l.bant_fora).toBe(true);
  });
  it("valor zero ou sem call não gera venda", () => {
    expect(() =>
      aplicar(novo(), "pagamento", { valor: 0, call_id: "x" }),
    ).toThrow();
    expect(() =>
      aplicar(novo(), "pagamento", { valor: 1000, call_id: "x" }),
    ).toThrow();
  });
  it("evento repetido não duplica", () => {
    const ev = e("entrada"),
      l = aplicarEvento(novo(), ev);
    expect(aplicarEvento(l, ev)).toBe(l);
  });
  it("não muta entrada", () => {
    const l = novo(),
      before = JSON.stringify(l);
    aplicar(l, "entrada");
    expect(JSON.stringify(l)).toBe(before);
  });
  it("rejeita datas futuras e eventos de outro lead", () => {
    expect(() =>
      aplicarEvento(
        novo(),
        e("entrada", {}, "sistema", "2027-01-01T10:00:00-03:00"),
      ),
    ).toThrow();
    expect(() =>
      aplicarEvento(novo(), { ...e("entrada"), lead_id: "outro" }),
    ).toThrow();
  });
  it("reagendamento preserva no-show e cria vínculo", () => {
    const l = {
      ...novo(),
      etapa: "no-show" as const,
      calls: [
        {
          id: "c1",
          inicio: seed.created_at,
          criada_em: seed.created_at,
          status: "no_show" as const,
          closer: "Demo",
          decisor_confirmado: false,
        },
      ],
    };
    const out = aplicar(
      l,
      "agenda",
      {
        call_id: "c2",
        call_pai: "c1",
        motivo: "Novo horário combinado após o no-show.",
        inicio: "2026-11-13T10:00:00-03:00",
      },
      "sdr",
    );
    expect(out.calls[0].status).toBe("no_show");
    expect(out.calls[1].call_pai).toBe("c1");
  });
  it("roda IA depois de 2h ou no fechamento", () => {
    const l = aplicarEvento(novo(), {
      ...e("mensagem", {}, "lead", "2026-11-12T15:30:00-03:00"),
      direcao: "entrada",
    });
    expect(precisaAnalisar(l, "2026-11-12T17:00:00-03:00")).toBe(false);
    expect(precisaAnalisar(l, "2026-11-12T17:30:00-03:00")).toBe(true);
    expect(precisaAnalisar(l, "2026-11-12T18:00:00-03:00")).toBe(true);
  });
});
describe("Base e métricas derivadas", () => {
  it("hidrata 62 leads (60 da base + 2 novos agora) sem erro", () => {
    const b = criarBase();
    expect(b).toHaveLength(62);
    expect(new Set(b.map((l) => l.id)).size).toBe(62);
  });
  it("12 conversas com pelo menos um áudio, telefones/e-mails falsos", () => {
    expect(sementes.filter((s) => s.cenario)).toHaveLength(12);
    for (const s of sementes) {
      expect(s.telefone).toMatch(/^\+55 00 90000-/);
      expect(s.email).toMatch(/@example.invalid$/);
      if (s.cenario)
        expect(
          s.eventos.some(
            (e) => e.tipo === "audio" || e.tipo === "resumo_ligacao",
          ),
        ).toBe(true);
    }
  });
  it("painel bate com os registros, sem métricas fixas", () => {
    const b = criarBase(),
      p = painel(b, filtrosIniciais);
    expect(p.base).toHaveLength(62);
    expect(p.vendas).toBe(b.filter((l) => l.pagamentos.length).length);
    expect(p.recebido).toBe(
      b.flatMap((l) => l.pagamentos).reduce((n, p) => n + p.valor, 0),
    );
    expect(p.funil[0].entraram).toBe(62);
    expect(p.quebra).toBe("respondido");
  });
  it("filtros são combinados e vazio não divide por zero", () => {
    const b = criarBase(),
      p = painel(b, { ...filtrosIniciais, sdr: "sdr-1", origem: "Tráfego" });
    expect(
      p.base.every((l) => l.sdr_id === "sdr-1" && l.origem === "Tráfego"),
    ).toBe(true);
    expect(painel([], filtrosIniciais).noshowPct).toBeNull();
  });
  it("mediana não é média", () => expect(mediana([1, 2, 90])).toBe(2));
  it.each([
    ["resposta", 80, "verde"],
    ["resposta", 60, "amarelo"],
    ["resposta", 59, "vermelho"],
    ["noshow", 9.9, "verde"],
    ["noshow", 10, "amarelo"],
    ["noshow", 20, "amarelo"],
    ["noshow", 21, "vermelho"],
    ["parados", 0, "verde"],
    ["parados", 5, "amarelo"],
    ["parados", 6, "vermelho"],
    ["venda", 60, "verde"],
  ])("régua %s / %s", (key, n, cor) =>
    expect(semaforo(key as string, n as number)).toBe(cor),
  );
});
describe("Proteções contra eventos atrasados e dados inválidos", () => {
  it("um BANT novo não reabre uma saída automaticamente", () => {
    const l = aplicar(
      novo(),
      "mover_sdr",
      { etapa: "banco", motivo: "Cadência encerrada." },
      "sdr",
    );
    const formulario = seed.eventos.find((e) => e.tipo === "bant")!.payload!
      .formulario;
    expect(aplicar(l, "bant", { formulario }).etapa).toBe("banco");
  });
  it("D14 atrasado não retira uma venda", () => {
    const l = { ...novo(), etapa: "vendido" as const };
    expect(aplicar(l, "cadencia", { dia: 14, sem_resposta: true }).etapa).toBe(
      "vendido",
    );
  });
  it("não contatar manual também bloqueia mensagens", () => {
    const l = aplicar(
      novo(),
      "mover_sdr",
      { etapa: "nao_contatar", motivo: "Pedido registrado pela SDR." },
      "sdr",
    );
    expect(l.nao_contatar).toBe(true);
    expect(() =>
      aplicarEvento(l, { ...e("mensagem", {}, "sdr"), direcao: "saida" }),
    ).toThrow("bloqueado");
  });
  it("recusa data inválida no agendamento", () =>
    expect(() =>
      aplicar(novo(), "agenda", { call_id: "x", inicio: "invalida" }),
    ).toThrow());
  it("IA não sugere venda nem comparecimento", () =>
    expect(() => sugerir("vendido")).toThrow("não pode sugerir"));
  it("nova análise sem sugestão limpa a anterior", () => {
    let l = sugerir("qualificacao");
    l = aplicar(l, "analise", { analise: analise("") });
    expect(l.sugestao).toBeNull();
  });
});
