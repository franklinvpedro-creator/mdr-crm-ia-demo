/** Testes da base parada. Autor: Pedro. */
import { describe, expect, it } from "vitest";
import { criarBase } from "../dados";
import { EQUIPE, REGUA } from "../config";
import { avisoLinguagem } from "../regras/scripts";
import { TEMPLATES, planejarDisparo, reaberturaPersonalizada, segmentoDo, segmentos, tarefasDeClique, type Template } from "../regras/reativacao";

const base = criarBase();
const pegar = (id: string) => base.find((l) => l.id === id)!;

describe("Segmentos", () => {
  it("cada lead cai em no máximo um segmento; não contatar, lead novo e call marcada ficam fora", () => {
    const s = segmentos(base);
    const ids = Object.values(s).flat().map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const l of Object.values(s).flat()) {
      expect(l.nao_contatar).toBe(false);
      expect(l.calls.some((c) => c.status === "agendada")).toBe(false);
      expect(l.primeiro_contato).toBeTruthy();
    }
  });
  it("no-show, perdido com motivo, sem resposta e follow-up parado têm gente", () => {
    const s = segmentos(base);
    expect(s.no_show.map((l) => l.id)).toContain("L-0060");
    expect(s.perdido.map((l) => l.id)).toContain("L-0059");
    expect(s.sem_resposta.length).toBeGreaterThan(0);
    expect(s.follow_up_parado.length).toBeGreaterThan(0);
    expect(segmentoDo(pegar("L-0008"))).toBeNull();
  });
});

describe("Disparo pelo WhatsApp oficial (simulação)", () => {
  it("sem opt-in não entra", () => {
    const l = planejarDisparo(base, "no_show").find((x) => x.lead.id === "L-0060")!;
    expect(l.lead.opt_in).toBeFalsy();
    expect(l.situacao).toBe("sem opt-in");
  });
  it("não contatar não entra em nenhum segmento", () => {
    for (const s of ["no_show", "perdido", "sem_resposta", "follow_up_parado"] as const)
      for (const l of planejarDisparo(base, s)) expect(l.lead.nao_contatar).toBe(false);
  });
  it("só com template aprovado", () => {
    const linhas = planejarDisparo(base, "follow_up_parado");
    expect(TEMPLATES.find((t) => t.segmento === "follow_up_parado")!.status).toBe("em análise");
    for (const l of linhas.filter((x) => x.lead.opt_in)) expect(l.situacao).toBe("template não aprovado");
  });
  it("no máximo 1 mensagem por dia por lead", () => {
    const prontas = planejarDisparo(base, "sem_resposta").filter((l) => l.situacao === "pronto (simulação)");
    expect(prontas.length).toBeGreaterThan(0);
    const enviados = prontas.map((p) => ({ lead_id: p.lead.id, em: REGUA.agora }));
    const de_novo = planejarDisparo(base, "sem_resposta", enviados);
    for (const l of de_novo.filter((x) => enviados.some((e) => e.lead_id === x.lead.id))) expect(l.situacao).toBe("já recebeu hoje");
    const amanha = planejarDisparo(base, "sem_resposta", enviados, "2026-11-13T10:00:00-03:00");
    expect(amanha.some((l) => l.situacao === "pronto (simulação)")).toBe(true);
  });
  it("respeita o horário de silêncio", () => {
    const noite = planejarDisparo(base, "sem_resposta", [], "2026-11-12T22:00:00-03:00");
    for (const l of noite.filter((x) => x.lead.opt_in)) expect(l.situacao).toBe("janela de silêncio");
  });
  it("preenche o nome da SDR no template sem resposta", () => {
    for (const x of planejarDisparo(base, "sem_resposta")) {
      expect(x.texto).toContain(`Aqui é a ${EQUIPE.find((p) => p.id === x.lead.sdr_id)!.nome.split(" ")[0]}, do MDR`);
      expect(x.texto).not.toContain("{{");
    }
  });
  it("templates e textos não prometem nada", () => {
    for (const t of TEMPLATES as Template[]) expect(avisoLinguagem(t.texto)).toEqual([]);
  });
});

describe("Reabertura personalizada", () => {
  it("usa o que o lead já disse, termina em pergunta e não promete", () => {
    for (const l of Object.values(segmentos(base)).flat()) {
      const t = reaberturaPersonalizada(l);
      expect(t.startsWith(`E aí, ${l.nome.split(" ")[0]}, beleza? Aqui é a ${EQUIPE.find((p) => p.id === l.sdr_id)!.nome.split(" ")[0]}, do MDR.`)).toBe(true);
      expect(t.trim().endsWith("?")).toBe(true);
      expect(avisoLinguagem(t), l.id).toEqual([]);
    }
  });
  it("traz a dor colhida quando existe", () => {
    const comDor = Object.values(segmentos(base)).flat().find((l) => l.analise?.fatos.dor.texto)!;
    expect(reaberturaPersonalizada(comDor)).toContain(comDor.analise!.fatos.dor.texto.replace(/[.!]+$/, ""));
  });
});

describe("Clique no e-mail vira tarefa", () => {
  it("a tarefa do clique é criada uma vez só, mesmo com dois cliques", () => {
    const t = tarefasDeClique(base);
    expect(t.filter((x) => x.lead.id === "L-0059")).toHaveLength(1);
    expect(tarefasDeClique(base, undefined, new Set(t.map((x) => x.id)))).toEqual([]);
  });
  it("não contatar não vira tarefa; a tarefa já traz a mensagem pronta", () => {
    const t = tarefasDeClique(base);
    expect(t.some((x) => x.lead.id === "L-0008")).toBe(false);
    for (const x of t) expect(x.mensagem).toBe(reaberturaPersonalizada(x.lead));
  });
});
