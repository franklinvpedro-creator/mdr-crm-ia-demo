import { describe, expect, it } from "vitest";
import { agregarMapa } from "../components/AtividadeMapa";
import type { Evento } from "../modelo";

const evento = (em: string, direcao: Evento["direcao"] = "saida"): Evento => ({
  id: em, lead_id: "teste", em, tipo: "mensagem", canal: "whatsapp", direcao,
  autor: { id: "sdr", nome: "SDR fictícia", papel: "sdr" }, texto: "Mensagem fictícia",
});

describe("mapa de atividade", () => {
  it("posiciona domingo e segunda em semanas diferentes sem perder contagens", () => {
    const r = agregarMapa([
      { created_at: "2026-11-08T10:00:00-03:00", eventos: [evento("2026-11-08T23:59:00-03:00"), evento("2026-11-09T00:01:00-03:00")] },
    ], "30dias", "2026-11-12T18:30:00-03:00");
    const domingo = r.dias.find(d => d.dia === "2026-11-08")!;
    const segunda = r.dias.find(d => d.dia === "2026-11-09")!;
    expect(domingo.linha).toBe(6);
    expect(segunda.linha).toBe(0);
    expect(segunda.semana).toBe(domingo.semana + 1);
    expect(domingo.leads).toBe(1);
    expect(domingo.contatos).toBe(1);
    expect(segunda.contatos).toBe(1);
    expect(r.semanas.reduce((n, s) => n + s.contatos, 0)).toBe(2);
  });
  it("limita os eventos ao período e relógio da demo, sem contar entrada do lead como contato", () => {
    const r = agregarMapa([
      { created_at: "2026-11-09T10:00:00-03:00", eventos: [
        evento("2026-11-08T10:00:00-03:00"),
        evento("2026-11-10T10:00:00-03:00", "entrada"),
        evento("2026-11-11T10:00:00-03:00"),
        evento("2026-11-12T19:00:00-03:00"),
      ] },
    ], "semana", "2026-11-12T18:30:00-03:00");
    expect(r.dias).toHaveLength(4);
    expect(r.semanas).toHaveLength(1);
    expect(r.semanas[0]).toMatchObject({ leads: 1, contatos: 1 });
  });
  it("mantém os dias sem atividade visíveis quando o filtro não encontra leads", () => {
    const r = agregarMapa([], "semana", "2026-11-12T18:30:00-03:00");
    expect(r.dias).toHaveLength(4);
    expect(r.dias.every(d => d.leads === 0 && d.contatos === 0)).toBe(true);
  });
});
