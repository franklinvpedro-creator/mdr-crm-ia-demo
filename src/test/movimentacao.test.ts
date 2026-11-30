import { describe, expect, it } from "vitest";
import { sementes } from "../dados";
import { REGUA } from "../config";
import type { Call, Etapa, Evento, Lead } from "../modelo";
import { aplicarEvento, iniciarLead } from "../regras/motor";
import { planejarMovimento } from "../regras/movimentacao";

const novo = (): Lead => iniciarLead(sementes[0]);
const call = (
  id: string,
  inicio: string,
  status: Call["status"] = "agendada",
): Call => ({
  id,
  inicio,
  criada_em: "2026-11-10T10:00:00-03:00",
  status,
  closer: "Closer fictício",
  decisor_confirmado: false,
});

describe("Planejamento de movimento pelo kanban", () => {
  it("abre o seletor quando não há destino", () => {
    expect(planejarMovimento(novo())).toEqual({ tipo: "mover" });
  });

  it("não registra movimento quando a coluna já é a atual", () => {
    expect(planejarMovimento(novo(), "novo")).toMatchObject({
      tipo: "bloqueado",
      mensagem: expect.stringContaining("já está"),
    });
  });

  it.each([undefined, "contatado", "agendado", "vendido"] as const)(
    "respeita o opt-out ao tentar %s",
    (destino) => {
      const lead = { ...novo(), nao_contatar: true };
      expect(planejarMovimento(lead, destino)).toMatchObject({
        tipo: "bloqueado",
        mensagem: expect.stringContaining("não receber contato"),
      });
    },
  );

  it("respeita a coluna Não contatar mesmo se o sinalizador estiver inconsistente", () => {
    const lead = { ...novo(), etapa: "nao_contatar" as const };
    expect(planejarMovimento(lead, "respondido").tipo).toBe("bloqueado");
  });

  it("encaminha agendamento ao formulário, sem criar call", () => {
    const lead = novo();
    expect(planejarMovimento(lead, "agendado")).toEqual({
      tipo: "agenda",
      etapa: "agendado",
    });
    expect(lead.calls).toEqual([]);
  });

  it("não permite venda sem call vinculável", () => {
    expect(planejarMovimento(novo(), "vendido")).toMatchObject({
      tipo: "bloqueado",
      mensagem: expect.stringContaining("vincule o pagamento"),
    });
  });

  it("encaminha venda ao pagamento sem criar valor ou registro", () => {
    const lead = novo();
    lead.calls = [call("c1", "2026-11-12T10:00:00-03:00", "realizada")];
    expect(planejarMovimento(lead, "vendido")).toEqual({
      tipo: "pagamento",
      etapa: "vendido",
    });
    expect(lead.recebido).toBe(0);
    expect(lead.pagamentos).toEqual([]);
  });

  it.each([
    ["call_feita", "realizada"],
    ["no-show", "no_show"],
  ] as const)("encaminha %s à marcação da call elegível", (etapa, status) => {
    const lead = novo();
    lead.calls = [call("c1", "2026-11-12T10:00:00-03:00")];
    expect(planejarMovimento(lead, etapa)).toEqual({
      tipo: "marcar_call",
      etapa,
      callId: "c1",
      status,
    });
    expect(lead.calls[0].status).toBe("agendada");
  });

  it("escolhe a call pendente mais recente que já começou", () => {
    const lead = novo();
    lead.calls = [
      call("antiga", "2026-11-10T10:00:00-03:00"),
      call("futura", "2026-11-13T10:00:00-03:00"),
      call("recente", "2026-11-12T16:00:00-03:00"),
      call("marcada", "2026-11-12T17:00:00-03:00", "realizada"),
    ];
    expect(planejarMovimento(lead, "call_feita")).toMatchObject({
      tipo: "marcar_call",
      callId: "recente",
    });
  });

  it("permite marcar exatamente no horário agendado", () => {
    const lead = novo();
    lead.calls = [call("agora", REGUA.agora)];
    expect(planejarMovimento(lead, "call_feita")).toMatchObject({
      tipo: "marcar_call",
      callId: "agora",
    });
  });

  it.each(["call_feita", "no-show"] as const)(
    "bloqueia %s quando não existe call",
    (etapa) => {
      expect(planejarMovimento(novo(), etapa)).toMatchObject({
        tipo: "bloqueado",
        mensagem: expect.stringContaining("ainda não tem call"),
      });
    },
  );

  it("bloqueia comparecimento antes do horário", () => {
    const lead = novo();
    lead.calls = [call("futura", "2026-11-13T10:00:00-03:00")];
    expect(planejarMovimento(lead, "no-show")).toMatchObject({
      tipo: "bloqueado",
      mensagem: expect.stringContaining("ainda não chegou"),
    });
  });

  it("não remarca calls que já receberam resultado", () => {
    const lead = novo();
    lead.calls = [call("feita", "2026-11-12T10:00:00-03:00", "realizada")];
    expect(planejarMovimento(lead, "no-show")).toMatchObject({
      tipo: "bloqueado",
      mensagem: expect.stringContaining("Não há call pendente"),
    });
  });

  it("ignora call com data inválida e não permite marcação", () => {
    const lead = novo();
    lead.calls = [call("invalida", "data inválida")];
    expect(planejarMovimento(lead, "call_feita").tipo).toBe("bloqueado");
  });

  it("recusa relógio inválido ao determinar comparecimento", () => {
    const lead = novo();
    lead.calls = [call("c1", REGUA.agora)];
    expect(planejarMovimento(lead, "call_feita", "inválido")).toMatchObject({
      tipo: "bloqueado",
      mensagem: expect.stringContaining("relógio"),
    });
  });

  it.each([
    "contatado",
    "respondido",
    "qualificacao",
    "perdido",
    "desqualificado",
    "agora_nao",
    "banco",
    "nao_contatar",
  ] satisfies Etapa[])(
    "mantém confirmação e regras do motor para %s",
    (etapa) => {
      expect(planejarMovimento(novo(), etapa)).toEqual({
        tipo: "mover",
        etapa,
      });
    },
  );

  it("não altera nenhuma parte do lead nem reordena suas calls", () => {
    const lead = novo();
    lead.calls = [
      call("c1", "2026-11-10T10:00:00-03:00"),
      call("c2", "2026-11-12T10:00:00-03:00"),
    ];
    const antes = structuredClone(lead);
    Object.freeze(lead.calls);
    Object.freeze(lead);
    for (const destino of [
      undefined,
      "contatado",
      "agendado",
      "call_feita",
      "no-show",
      "vendido",
    ] as const)
      planejarMovimento(lead, destino);
    expect(lead).toEqual(antes);
  });
});

describe("Retomada manual pelo agendamento", () => {
  const preparar = (etapa: Etapa = "banco"): Lead => ({
    ...novo(),
    etapa,
    historico: [
      {
        id: "historico-anterior",
        de: "respondido",
        para: etapa,
        em: "2026-11-11T10:00:00-03:00",
        quem: "SDR fictícia",
        ator: "sdr",
        motivo: "Registro anterior fictício.",
        evento_id: "evento-anterior",
      },
    ],
  });
  const agenda = (
    lead: Lead,
    payload: Record<string, unknown> = {},
    papel: Evento["autor"]["papel"] = "sdr",
  ): Evento => ({
    id: "agenda-retomada",
    lead_id: lead.id,
    tipo: "agenda",
    em: REGUA.agora,
    canal: "agenda",
    direcao: "interno",
    autor: { id: "sdr-ficticia", nome: "SDR fictícia", papel },
    texto: "Novo horário combinado com o lead.",
    payload: {
      call_id: "call-retomada",
      inicio: "2026-11-13T10:00:00-03:00",
      ...payload,
    },
  });

  it.each([
    "banco",
    "agora_nao",
    "perdido",
    "desqualificado",
    "no-show",
    "call_feita",
    "vendido",
  ] as const)(
    "permite %s → agendado com SDR e justificativa explícita",
    (etapa) => {
      const lead = preparar(etapa);
      const resultado = aplicarEvento(
        lead,
        agenda(lead, {
          retomada_manual: true,
          motivo: "Lead pediu para retomar a conversa com nova call.",
        }),
      );
      expect(resultado.etapa).toBe("agendado");
      expect(resultado.calls).toHaveLength(1);
      expect(resultado.historico.at(-1)).toMatchObject({
        de: etapa,
        para: "agendado",
        ator: "sdr",
        quem: "SDR fictícia",
        motivo: "Lead pediu para retomar a conversa com nova call.",
      });
    },
  );

  it.each(["sistema", "gestor", "lead"] as const)(
    "rejeita retomada por %s sem alterar o lead",
    (papel) => {
      const lead = preparar();
      const antes = structuredClone(lead);
      expect(() =>
        aplicarEvento(
          lead,
          agenda(
            lead,
            {
              retomada_manual: true,
              motivo: "Uma justificativa não substitui a SDR.",
            },
            papel,
          ),
        ),
      ).toThrow("Retomada de etapa exige a SDR");
      expect(lead).toEqual(antes);
    },
  );

  it.each([undefined, "", "   ", 123])(
    "rejeita motivo inválido %s antes de registrar call",
    (motivo) => {
      const lead = preparar();
      const antes = structuredClone(lead);
      expect(() =>
        aplicarEvento(
          lead,
          agenda(lead, {
            retomada_manual: true,
            motivo,
          }),
        ),
      ).toThrow("Informe o motivo da retomada");
      expect(lead).toEqual(antes);
    },
  );

  it.each(["banco", "no-show", "vendido"] as const)(
    "sem flag não reabre %s automaticamente",
    (etapa) => {
      const lead = preparar(etapa);
      const resultado = aplicarEvento(
        lead,
        agenda(lead, { motivo: "Não foi confirmada retomada." }),
      );
      expect(resultado.etapa).toBe(etapa);
      expect(resultado.historico).toEqual(lead.historico);
    },
  );

  it("exige booleano true explícito para autorizar a retomada", () => {
    const lead = preparar();
    const resultado = aplicarEvento(
      lead,
      agenda(lead, {
        retomada_manual: "true",
        motivo: "Retomada não confirmada por flag válida.",
      }),
    );
    expect(resultado.etapa).toBe("banco");
  });

  it("preserva a call original no reagendamento com retomada", () => {
    const lead = preparar("no-show");
    lead.calls = [call("original", "2026-11-12T10:00:00-03:00", "no_show")];
    const resultado = aplicarEvento(
      lead,
      agenda(lead, {
        call_pai: "original",
        retomada_manual: true,
        motivo: "Lead confirmou novo horário depois de não comparecer.",
      }),
    );
    expect(resultado.etapa).toBe("agendado");
    expect(resultado.calls[0].status).toBe("no_show");
    expect(resultado.calls[1].call_pai).toBe("original");
    expect(lead.calls).toHaveLength(1);
  });

  it("continua bloqueando opt-out mesmo com retomada justificada pela SDR", () => {
    const lead = { ...preparar("nao_contatar"), nao_contatar: true };
    expect(() =>
      aplicarEvento(
        lead,
        agenda(lead, {
          retomada_manual: true,
          motivo: "O opt-out continua valendo.",
        }),
      ),
    ).toThrow("opt-out");
    expect(lead.calls).toHaveLength(0);
  });
});
