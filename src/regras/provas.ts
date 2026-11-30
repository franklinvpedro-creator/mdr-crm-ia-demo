/**
 * Provas sociais (reunião de 13/11, item 14): biblioteca de prints, áudios e
 * vídeos por especialidade, prova sugerida na conversa e na nutrição até a
 * call, e quantas vezes cada uma foi usada e respondida. Só prova autorizada
 * é sugerida. Na demo, a biblioteca tem só títulos; o arquivo real entra na
 * versão de produção. Funções puras.
 * Autor: Pedro.
 */
import type { Evento, Lead } from "../modelo";
import { EQUIPE } from "../config";
import { ms } from "./motor";
import dados from "../dados/provas.json";

export type TipoProva = "print" | "audio" | "video";
export const NOME_TIPO_PROVA: Record<TipoProva, string> = { print: "Print", audio: "Áudio", video: "Vídeo" };
export type Prova = {
  id: string;
  tipo: TipoProva;
  titulo: string;
  /** Especialidade do aluno, ou "Todas". */
  especialidade: string;
  area: string;
  autorizada: boolean;
  duracao?: string;
};
export const PROVAS = dados.provas as Prova[];
const norm = (t: string) =>
  t
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
/** Prova autorizada da mesma especialidade; sem ela, a de "Todas". */
export function provaSugerida(l: Lead, provas: Prova[] = PROVAS): Prova | null {
  const ok = provas.filter((p) => p.autorizada);
  const esp = norm(l.especialidade || "");
  return ok.find((p) => esp && norm(p.especialidade) === esp) || ok.find((p) => p.especialidade === "Todas") || null;
}
/** Mensagens da SDR que levaram uma prova. */
export const usosDeProva = (leads: Lead[]) =>
  leads.flatMap((l) => l.eventos.filter((e) => e.tipo === "mensagem" && e.direcao === "saida" && e.payload?.prova_id).map((e) => ({ lead: l, e })));
const DIA = 86400000;
export type MetricaProva = { prova: Prova; usos: number; respostas: number; pct: number | null };
/** Usos e respostas em até 24 h, por prova. */
export function metricasProvas(leads: Lead[], provas: Prova[] = PROVAS): MetricaProva[] {
  const us = usosDeProva(leads);
  return provas.map((p) => {
    const meus = us.filter((u) => u.e.payload!.prova_id === p.id);
    const respostas = meus.filter(({ lead, e }) =>
      lead.eventos.some(
        (x) => x.direcao === "entrada" && ["mensagem", "audio"].includes(x.tipo) && ms(x.em) > ms(e.em) && ms(x.em) - ms(e.em) <= DIA,
      ),
    ).length;
    return { prova: p, usos: meus.length, respostas, pct: meus.length ? Math.round((respostas / meus.length) * 100) : null };
  });
}
/** Texto da mensagem que registra a prova enviada. */
export const textoProva = (p: Prova) => `${NOME_TIPO_PROVA[p.tipo]} enviado: ${p.titulo}.`;

/* ---------- Dados fictícios da demonstração (só a App aplica) ---------- */
type UsoDemo = { id: string; lead_id: string; em: string; autor: string; prova_id: string };
export function eventosProvaDemo(): Evento[] {
  return (dados.usos as UsoDemo[]).map((u) => {
    const a = EQUIPE.find((x) => x.id === u.autor)!;
    const p = PROVAS.find((x) => x.id === u.prova_id)!;
    return {
      id: u.id,
      lead_id: u.lead_id,
      tipo: "mensagem",
      em: u.em,
      canal: "whatsapp",
      direcao: "saida",
      autor: { id: a.id, nome: a.nome, papel: a.papel },
      texto: textoProva(p),
      payload: { prova_id: p.id },
    };
  });
}
