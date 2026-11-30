/**
 * Qualificação (reunião de 13/11, item 01): campos novos do formulário
 * (principal dificuldade e situação de atendimento), presença do decisor
 * respondida na agenda e respostas que não batem entre formulário, conversa
 * e agenda. As regras só apontam; quem decide é a SDR.
 * Funções puras.
 * Autor: Pedro.
 */
import type { Lead } from "../modelo";
import { fatosEfetivos } from "./motor";

export const SITUACOES_ATENDIMENTO = [
  { id: "consultorio_proprio", nome: "Consultório próprio" },
  { id: "clinica_terceiros", nome: "Clínica de terceiros" },
  { id: "plantao", nome: "Só plantão" },
  { id: "misto", nome: "Misto: plantão e consultório" },
] as const;
export const nomeAtendimento = (id?: string) => SITUACOES_ATENDIMENTO.find((s) => s.id === id)?.nome || id || "";
/** Rótulos das respostas do formulário, na ordem de leitura. */
export const ROTULOS_FORMULARIO: Record<string, string> = {
  nome: "Nome",
  whatsapp: "WhatsApp fictício",
  email: "E-mail fictício",
  medico: "É médico(a)?",
  tem_especialidade: "Tem especialidade?",
  especialidade: "Especialidade",
  atendimento: "Situação de atendimento",
  semana: "Como está a semana?",
  dificuldade: "Principal dificuldade",
  desejo: "O que quer mudar",
  faturamento: "Faturamento mensal",
  prazo: "Quando quer mudar?",
};
/** Resposta da agenda sobre quem decide (reunião de 13/11: resposta obrigatória). */
export const RESPOSTAS_DECISOR = [
  { id: "confirmado", nome: "Sim, quem decide confirmou presença", confirmado: true },
  { id: "sozinho", nome: "Decide sozinho", confirmado: true },
  { id: "pendente", nome: "Ainda não confirmou", confirmado: false },
] as const;
export type RespostaDecisor = (typeof RESPOSTAS_DECISOR)[number]["id"];

const norm = (t: string) =>
  t
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
/** Prazo em três faixas: agora (até 30 dias), em até 3 meses, depois. */
export function faixaPrazo(texto: string): "agora" | "tres_meses" | "depois" | null {
  const t = norm(texto);
  if (!t) return null;
  if (/\b(6|seis|doze|12)\s+meses|ano que vem|proximo ano|depois de|em (janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)|me chama em/.test(t)) return "depois";
  if (/\b(3|tres|2|dois|duas)\s+meses|trimestre/.test(t)) return "tres_meses";
  if (/\bagora\b|\bja\b|imediat|30 dias|este mes|esse mes|proximas semanas/.test(t)) return "agora";
  return null;
}
const NOME_FAIXA = { agora: "agora ou em até 30 dias", tres_meses: "em até 3 meses", depois: "mais para frente" };
export type Incoerencia = { id: string; campo: string; texto: string };
/**
 * Respostas que não batem. Só regras fechadas: especialidade, prazo do
 * formulário contra a conversa, situação de atendimento contra a semana e a
 * resposta do decisor na agenda contra a conversa.
 */
export function incoerencias(l: Lead): Incoerencia[] {
  const out: Incoerencia[] = [];
  const f = l.formulario;
  const fatos = fatosEfetivos(l);
  if (f) {
    if (norm(f.tem_especialidade || "") === "nao" && (f.especialidade || "").trim())
      out.push({ id: "especialidade-nao", campo: "especialidade", texto: `Disse que não tem especialidade, mas informou ${f.especialidade}.` });
    const a = norm(f.especialidade || ""),
      b = norm(l.especialidade || "");
    if (a && b && !a.includes(b) && !b.includes(a))
      out.push({ id: "especialidade", campo: "especialidade", texto: `Especialidade no formulário (${f.especialidade}) diferente da ficha (${l.especialidade}).` });
    const prazoConversa = fatos?.bant.prazo;
    const doForm = faixaPrazo(f.prazo || ""),
      daConversa = prazoConversa && prazoConversa.status !== "nao_colhido" ? faixaPrazo(prazoConversa.resumo || prazoConversa.trecho || "") : null;
    if (doForm && daConversa && doForm !== daConversa)
      out.push({
        id: "prazo",
        campo: "prazo",
        texto: `Prazo do formulário (${f.prazo}) não bate com a conversa: lá ficou ${NOME_FAIXA[daConversa]}.`,
      });
    if (f.atendimento === "plantao" && /consultorio/.test(norm(f.semana || "")) && !/(sem|nenhum|nao tenho)\s+consultorio/.test(norm(f.semana || "")))
      out.push({ id: "atendimento", campo: "atendimento", texto: "Marcou só plantão, mas a semana cita consultório." });
  }
  const agendada = l.calls.filter((c) => c.status === "agendada");
  const outros = (fatos?.decisores || []).filter((d) => d.papel !== "proprio");
  if (agendada.some((c) => c.decisor === "sozinho") && outros.length)
    out.push({ id: "decisor-sozinho", campo: "decisor", texto: `Na agenda ficou que decide sozinho, mas a conversa cita ${outros.map((d) => papel(d.papel)).join(" e ")}.` });
  if (agendada.some((c) => c.decisor_confirmado) && outros.some((d) => d.vai_estar_na_call === "nao"))
    out.push({ id: "decisor-ausente", campo: "decisor", texto: "A agenda diz que quem decide confirmou, mas a conversa diz que não vai estar na call." });
  return out;
}
const papel = (p: string) => ({ conjuge: "cônjuge", pai: "o pai", mae: "a mãe", socio: "sócio", outro: "outra pessoa" })[p] || p;
