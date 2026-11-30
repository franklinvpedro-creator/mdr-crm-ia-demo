/** Evidências, estados vazios e aprovação explícita do gestor. Autor: Pedro. */
import { createElement as h } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MdrOSAprendizados } from "../components/MdrOSAprendizados";
import type { AprendizadosOS, EstrategiaOS, TemaOS } from "../regras/mdros/memoria-tipos";
const tema: TemaOS = { tema: "objecao:1", titulo: "Decisor na conversa", total: 7, porUsuario: [{ id: "sdr-1", nome: "Lia Venturi", total: 4 }, { id: "sdr-2", nome: "Nina Valença", total: 3 }], ajudouPct: 75, semResposta: 0, naoAjudou: 1, exemplo: "Como respondo que precisa falar com o marido?" };
const estrategia: EstrategiaOS = { id: "treino-decisor", tema: "objecao:1", tipo: "treino", titulo: "Treinar a conversa com o decisor", evidencia: "Lia 4 e Nina 3: 7 perguntas em 7 dias.", muda: "Usar a pergunta de prevenção.", onde: "Checklist antes da call.", metrica: "Medir se as perguntas sobre o tema caíram.", revisao_em: "2026-11-19T18:30:00-03:00", dica: "Confirme quem decide junto.", privado: false, acao: { rotulo: "Abrir no Playbook", destino: "scripts", aba: "playbook" } };
const vazio: AprendizadosOS = { maisPerguntado: [], semResposta: [], sugeridas: [], aprovadas: [], descartadas: [] };
const tela = (dados: AprendizadosOS) => renderToString(h(MdrOSAprendizados, { dados, aprovar: () => {}, descartar: () => {}, executar: () => {}, criarScript: () => {} })).replace(/<!--.*?-->/g, "");
describe("MDR OS · painel de aprendizados", () => {
  it("quatro áreas acessíveis e estados vazios sem percentual inventado", () => {
    const html = tela(vazio);
    expect(html).toContain('data-testid="mdros-aprendizados"');
    for (const titulo of ["Mais perguntado", "Sem resposta ainda", "Estratégias sugeridas", "Aprovadas"]) expect(html).toContain(titulo);
    expect(html).toContain("Nenhuma pergunta neste período.");
    expect(html).not.toContain("100%");
  });
  it("mostra contagem, participantes e avaliações dos dados", () => {
    const html = tela({ ...vazio, maisPerguntado: [tema] });
    expect(html).toContain("Lia 4 · Nina 3");
    expect(html).toContain("75% das avaliações marcaram Ajudou");
    expect(tela({ ...vazio, maisPerguntado: [{ ...tema, ajudouPct: null }] })).toContain("Sem avaliação ainda");
  });
  it("lacunas mostram exemplo e quantidade sem resposta", () => {
    const html = tela({ ...vazio, semResposta: [{ ...tema, semResposta: 3, exemplo: "Como funciona o acompanhamento?" }] });
    expect(html).toContain("Como funciona o acompanhamento?");
    expect(html).toContain(">3</b>");
  });
  it("estratégia exige ação explícita e expõe evidência, mudança e revisão", () => {
    const html = tela({ ...vazio, sugeridas: [estrategia] });
    expect(html).toContain('data-tipo="treino"');
    expect(html).toContain("Lia 4 e Nina 3: 7 perguntas em 7 dias.");
    expect(html).toContain("Revisar em 19/11");
    expect(html).toContain("Aprovar");
    expect(html).toContain("Descartar");
    expect(html).not.toContain("Abrir no Playbook");
  });
  it("resposta padrão começa vazia e Aprovar fica desabilitado", () => {
    const html = tela({ ...vazio, sugeridas: [{ ...estrategia, tipo: "resposta_padrao" }] });
    expect(html).toContain('data-testid="mdros-resposta-padrao"');
    expect(html).toContain("Obrigatória antes de aprovar");
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>.*?Aprovar/s);
  });
  it("aprovada mostra data e botão que abre o fluxo existente", () => {
    const html = tela({ ...vazio, aprovadas: [{ estrategia, status: "aprovada", em: "2026-11-12T18:30:00-03:00" }] });
    expect(html).toContain('data-testid="mdros-estrategia-aprovada"');
    expect(html).toContain("Aprovada em 12/11");
    expect(html).toContain("Abrir no Playbook");
  });
  it("coaching se identifica como Só gestor e scripts seguem no editor", () => {
    expect(tela({ ...vazio, sugeridas: [{ ...estrategia, tipo: "coaching", privado: true }] })).toContain("Só gestor");
    const html = tela({ ...vazio, aprovadas: [{ estrategia: { ...estrategia, tipo: "script_novo", script: { titulo: "Resposta a revisar" } }, status: "aprovada", em: "2026-11-12T18:30:00-03:00" }] });
    expect(html).toContain("Criar script");
  });
});
