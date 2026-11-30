/** Renderização e limites visuais do chat. Autor: Pedro. */
import { createElement as h } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MdrOS, type MdrOSProps } from "../components/MdrOS";
import { EQUIPE } from "../config";
import type { TrocaOS } from "../regras/mdros/tipos";
const caio = EQUIPE.find((u) => u.papel === "gestor")!;
const lia = EQUIPE.find((u) => u.id === "sdr-1")!;
const exemplo: TrocaOS = { id: "q-1", usuario_id: caio.id, pergunta: "Como está o funil?", ajudou: null, resposta: { status: "respondida", resumo: "2 leads esperam resposta.", total: 2, itens: [{ nome: "Lead fictício", detalhe: "Sem primeiro contato", lead_id: "L-0061" }], regra: "alertasSemResposta", filtro: "Sem primeiro contato", periodo: "Hoje", acoes: [{ rotulo: "Prospecção", destino: "prospeccao" }], perguntas: ["Como está a agenda?", "Quem está parado?"], ferramenta: "alertasSemResposta", intencao: "novos_sem_resposta", mais: 0, fonte: "Dados do CRM em 12/11, 18:30 (relógio da demonstração)." } };
const base: MdrOSProps = { quem: caio, setQuem: () => {}, historico: [], perguntar: () => {}, avaliar: () => {}, executar: () => {} };
const tela = (p: Partial<MdrOSProps> = {}) => renderToString(h(MdrOS, { ...base, ...p })).replace(/<!--.*?-->/g, "");
describe("MDR OS · tela", () => {
  it("gestor vê identidade, seletor, perguntas e campo acessível", () => {
    const html = tela();
    expect(html).toContain('data-testid="tela-mdr-os"');
    expect(html).toContain("A inteligência do CRM. Pergunte em português; a resposta vem dos dados de agora.");
    expect(html).toContain('aria-label="Ver como"');
    expect(html).toContain("Caio (gestor)");
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain("Como está o funil?");
    expect(html).toContain('for="mdros-pergunta"');
  });
  it("SDR vê aviso de memória e sugestões da própria operação", () => {
    const html = tela({ quem: lia });
    expect(html).toContain("Suas perguntas ficam salvas para melhorar scripts e treinos. O gestor vê os temas mais perguntados.");
    expect(html).toContain("Quem eu chamo agora?");
    expect(html).not.toContain("Como está o funil?");
  });
  it("histórico visual de um perfil não aparece no outro", () => {
    expect(tela({ historico: [exemplo] })).toContain("Lead fictício");
    expect(tela({ quem: lia, historico: [exemplo] })).not.toContain("Lead fictício");
  });
  it("resposta traz fonte, evidência recolhida, ações e feedback", () => {
    const html = tela({ historico: [exemplo] });
    expect(html).toContain('data-total="2"');
    expect(html).toContain("Como cheguei nisso");
    expect(html).not.toContain("<details open");
    expect(html).toContain("Dados do CRM em 12/11, 18:30");
    expect(html).toContain("Ajudou");
    expect(html).toContain("Não ajudou");
    expect(html).toContain("Prospecção");
  });
  it("limita a cinco itens, duas ações e três perguntas relacionadas", () => {
    const r = { ...exemplo, resposta: { ...exemplo.resposta, itens: Array.from({ length: 8 }, (_, i) => ({ nome: `Pessoa ${i}`, detalhe: "Fictícia" })), acoes: Array.from({ length: 4 }, (_, i) => ({ rotulo: `Ação ${i}`, destino: "painel" as const })), perguntas: ["Pergunta A", "Pergunta B", "Pergunta C", "Pergunta D"], mais: 3 } };
    const html = tela({ historico: [r] });
    expect(html).toContain("Pessoa 4");
    expect(html).not.toContain("Pessoa 5");
    expect(html).toContain("Mais 3 itens");
    expect(html).toContain("Ação 1");
    expect(html).not.toContain("Ação 2");
    expect(html).not.toContain("Pergunta D");
  });
  it("dica aprovada aparece antes do resumo e o painel pode receber aprendizados", () => {
    const html = tela({ historico: [{ ...exemplo, resposta: { ...exemplo.resposta, dica: "Confirme quem decide junto." } }], dicas: [{ id: "d-1", texto: "Use a fila do dia." }], painel: h("div", {}, "Aprendizados aprovados") });
    expect(html.indexOf("Confirme quem decide junto.")).toBeLessThan(html.indexOf("2 leads esperam resposta."));
    expect(html).toContain("Combinado com o gestor");
    expect(html).toContain("Use a fila do dia.");
    expect(html).toContain("Aprendizados aprovados");
  });
});
