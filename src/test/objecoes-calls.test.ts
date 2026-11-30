/** Testes da biblioteca de objeções das calls. Autor: Pedro. */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { criarBase } from "../dados";
import { checklistCall } from "../regras/playbook";
import { OBJECOES_CALL, PERGUNTAS_PREVENCAO, analisarCall, bibliotecaDeObjecoes, callJaImportada, detectarObjecoes } from "../regras/objecoes-calls";

const ler = (n: string) => readFileSync(resolve("src/dados/transcricoes", n), "utf8");
const FRASES: Record<number, string> = {
  1: "Lead: Preciso falar com meu marido antes.",
  2: "Lead: Não tenho limite no cartão pra isso.",
  3: "Lead: Acabei de fazer um investimento no consultório.",
  4: "Lead: O preço me pegou de surpresa.",
  5: "Lead: Ainda não tenho pacientes e as parcelas me preocupam.",
  6: "Lead: Nunca fiz mentoria, dá medo.",
  7: "Lead: Vou pensar e te falo.",
  8: "Lead: Agora não é o momento.",
  9: "Lead: Já tentei agência e não funcionou.",
  10: "Lead: Se eu largar o plantão, fico sem caixa.",
  11: "Lead: Minha cidade é pequena.",
  12: "Lead: Tem alguém que não deu certo?",
};

describe("Detecção das 12 objeções", () => {
  for (const o of OBJECOES_CALL)
    it(`${o.id}. ${o.titulo}`, () => {
      const a = detectarObjecoes(FRASES[o.id]);
      expect(a.map((x) => x.objecao)).toContain(o.id);
      expect(a.find((x) => x.objecao === o.id)!.trecho).toBe(FRASES[o.id].replace("Lead: ", ""));
    });
  it("lê só a fala do lead quando a transcrição marca quem fala", () => {
    expect(detectarObjecoes("Closer: Vou pensar numa proposta.\nLead: Gostei bastante.")).toEqual([]);
  });
  it("transcrição sem objeção não quebra", () => {
    expect(detectarObjecoes("Lead: Gostei, vamos começar.")).toEqual([]);
    expect(detectarObjecoes("")).toEqual([]);
    expect(bibliotecaDeObjecoes([analisarCall("x", "Sem objeção", "Lead: Fechado.", "Fechada")]).every((o) => o.calls === 0)).toBe(true);
  });
});

describe("Biblioteca", () => {
  const calls = [
    analisarCall("1", "Fechada", ler("call-01-fechada.txt"), "Fechada"),
    analisarCall("2", "Perdida", ler("call-02-perdida.txt"), "Perdida"),
    analisarCall("3", "Remarcada", ler("call-03-remarcada.txt"), "Remarcada"),
  ];
  const lib = bibliotecaDeObjecoes(calls);
  it("reconhece a call de exemplo repetida com caixa, acentos e espaços diferentes", () => {
    const texto = ler("call-02-perdida.txt");
    expect(callJaImportada(calls, texto)).toBe(true);
    const variante = "  " + texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toUpperCase().replace(/\s+/g, "  \n ") + " ";
    expect(callJaImportada(calls, variante)).toBe(true);
    expect(bibliotecaDeObjecoes(calls)).toEqual(lib);
  });
  it("aceita conteúdo novo e reconhece a repetição depois da primeira importação", () => {
    const texto = "Lead: Preciso pensar. Vou conferir minha agenda de plantões e te retorno na terça.";
    expect(callJaImportada(calls, texto)).toBe(false);
    const nova = analisarCall("4", "Outra call", texto, "Perdida");
    expect(callJaImportada([...calls, nova], texto)).toBe(true);
    expect(bibliotecaDeObjecoes([...calls, nova]).find((o) => o.id === 7)!.resultados.Perdida).toBe(2);
    expect(callJaImportada(calls, "  ")).toBe(false);
  });
  it("conta em quantas calls cada objeção apareceu e o resultado certo", () => {
    const decisor = lib.find((o) => o.id === 1)!;
    expect(decisor.calls).toBe(2);
    expect(decisor.resultados).toMatchObject({ Fechada: 1, Remarcada: 1, Perdida: 0 });
    const pensar = lib.find((o) => o.id === 7)!;
    expect(pensar.resultados.Perdida).toBe(1);
  });
  it("as três transcrições cobrem as 12 objeções", () => {
    expect(lib.every((o) => o.calls > 0)).toBe(true);
  });
  it("cada objeção traz frase de exemplo, resposta e prevenção, e as perguntas que a evitam", () => {
    for (const o of lib) {
      expect(o.exemplo).toBeTruthy();
      expect(o.resposta && o.prevencao).toBeTruthy();
    }
    expect(lib.find((o) => o.id === 10)!.perguntas).toContain("Quanto você fatura hoje e quantos plantões faz por mês?");
  });
});

describe("Checklist antes da call", () => {
  it("traz as 8 perguntas de prevenção, ligadas às objeções que evitam", () => {
    expect(PERGUNTAS_PREVENCAO).toHaveLength(8);
    const comCall = criarBase().find((l) => checklistCall(l))!;
    const c = checklistCall(comCall)!;
    expect(c.prevencao).toHaveLength(8);
    expect(c.prevencao[0].evita).toEqual(["Preciso falar com meu marido / meus pais"]);
    expect(c.itens.map((i) => i.id)).toEqual(["bant", "decisor", "vespera", "uma_hora"]);
    const cobertas = new Set(PERGUNTAS_PREVENCAO.flatMap((p) => p.evita));
    // A 12 ("tem alguém que não deu certo?") é prevenida com depoimentos, não com pergunta.
    expect(cobertas.size).toBe(11);
    expect(cobertas.has(12)).toBe(false);
  });
});
