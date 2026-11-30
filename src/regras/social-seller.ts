/**
 * Social Seller (reunião de 13/11, item 11): roteiro, aderência, abordagens,
 * respostas e resultados, para a gestão de metas e bônus. A pessoa e os
 * números são fictícios; as metas são proposta e o bônus fica a definir.
 * Lead e call vêm do CRM: a abordagem ligada a um lead herda o resultado dele.
 * Funções puras.
 * Autor: Pedro.
 */
import type { Lead, SeedLead } from "../modelo";
import { REGUA } from "../config";
import { horas, ms } from "./motor";
import { capacidades } from "./trocas";
import type { Script } from "./scripts";
import dados from "../dados/social-seller.json";

export type TipoAbordagem = "direct" | "comentario" | "story";
export const TIPOS_ABORDAGEM: { id: TipoAbordagem; nome: string }[] = [
  { id: "direct", nome: "Direct" },
  { id: "comentario", nome: "Comentário" },
  { id: "story", nome: "Resposta a story" },
];
export type ResultadoAbordagem = "sem_resposta" | "respondeu" | "conversa";
export const RESULTADOS_ABORDAGEM: { id: ResultadoAbordagem; nome: string }[] = [
  { id: "sem_resposta", nome: "Sem resposta" },
  { id: "respondeu", nome: "Respondeu" },
  { id: "conversa", nome: "Virou conversa" },
];
export type ResultadoFinal = ResultadoAbordagem | "lead" | "call";
export const NOME_RESULTADO_FINAL: Record<ResultadoFinal, string> = {
  sem_resposta: "Sem resposta",
  respondeu: "Respondeu",
  conversa: "Virou conversa",
  lead: "Virou lead",
  call: "Call marcada",
};
export type Abordagem = {
  id: string;
  em: string;
  /** @ do perfil, sem a arroba. */
  perfil: string;
  tipo: TipoAbordagem;
  /** Houve interação com o perfil antes da abordagem (passo 1 do roteiro). */
  aquecida: boolean;
  script_id: string | null;
  resultado: ResultadoAbordagem;
  lead_id?: string;
  /** Última mudança registrada pela Social Seller (respondeu, virou conversa, passou para a SDR). */
  atualizada_em?: string;
};
export type PassoRoteiro = { id: string; nome: string; detalhe: string };
export const SOCIAL_SELLER = dados.perfil as { id: string; nome: string; iniciais: string; codigo: string };
export const METAS_SOCIAL = dados.metas as { abordagensDia: number; respostasPct: number; leadsSemana: number; status: "proposta" };
export const ROTEIRO_SOCIAL = dados.roteiro as PassoRoteiro[];
export const ABORDAGENS = dados.abordagens as Abordagem[];
/** Tag que liga um script aprovado ao Direct do Social Seller. */
export const TAG_SOCIAL = "social seller";
export const scriptsDoSocial = (scripts: Script[]) =>
  scripts.filter((s) => s.status === "aprovado" && (s.tags || []).some((t) => t.toLowerCase() === TAG_SOCIAL));

/** Lead e call vêm do CRM; sem lead ligado, vale o que a Social Seller registrou. */
export function resultadoFinal(a: Abordagem, leads: Lead[]): ResultadoFinal {
  const l = a.lead_id ? leads.find((x) => x.id === a.lead_id) : undefined;
  if (l) return l.calls.length ? "call" : "lead";
  return a.resultado;
}
const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : null);
const DIA = 86400000;
export const diaDe = (iso: string) => iso.slice(0, 10);

export function resumoSocialSeller(abordagens: Abordagem[], leads: Lead[], scripts: Script[], agora: string = REGUA.agora) {
  const hoje = diaDe(agora);
  const semana = abordagens.filter((a) => ms(a.em) <= ms(agora) && ms(a.em) > ms(agora) - 7 * DIA);
  const finais = semana.map((a) => resultadoFinal(a, leads));
  const directs = semana.filter((a) => a.tipo === "direct");
  const aprovados = new Set(scriptsDoSocial(scripts).map((s) => s.id));
  // Dias no fuso da demonstração (-03:00), do mais antigo para hoje.
  const local = ms(agora) - 3 * 3600000;
  const dias = Array.from({ length: 7 }, (_, i) => new Date(local - (6 - i) * DIA).toISOString().slice(0, 10));
  const porDia = dias.map((d) => ({ dia: d, n: abordagens.filter((a) => diaDe(a.em) === d).length }));
  const diaUtil = (d: string) => {
    const w = new Date(`${d}T12:00:00-03:00`).getUTCDay();
    return w >= 1 && w <= 5;
  };
  const respondidas = finais.filter((r) => r !== "sem_resposta").length;
  return {
    hoje: abordagens.filter((a) => diaDe(a.em) === hoje && ms(a.em) <= ms(agora)).length,
    metaDia: METAS_SOCIAL.abordagensDia,
    porDia,
    diasUteis: porDia.filter((x) => diaUtil(x.dia)).length,
    diasNaMeta: porDia.filter((x) => diaUtil(x.dia) && x.n >= METAS_SOCIAL.abordagensDia).length,
    semana: semana.length,
    respostas: respondidas,
    pctRespostas: pct(respondidas, semana.length),
    conversas: finais.filter((r) => r === "conversa" || r === "lead" || r === "call").length,
    leads: finais.filter((r) => r === "lead" || r === "call").length,
    calls: finais.filter((r) => r === "call").length,
    directs: directs.length,
    /** Aderência ao roteiro: Direct depois de aquecer o perfil. */
    pctAquecidas: pct(directs.filter((a) => a.aquecida).length, directs.length),
    /** Aderência ao roteiro: Direct com script aprovado. */
    pctComScript: pct(directs.filter((a) => a.script_id && aprovados.has(a.script_id)).length, directs.length),
    scriptsAprovados: aprovados.size,
    porTipo: TIPOS_ABORDAGEM.map((t) => {
      const d = semana.filter((a) => a.tipo === t.id);
      const r = d.filter((a) => resultadoFinal(a, leads) !== "sem_resposta").length;
      return { tipo: t.id, nome: t.nome, n: d.length, respostas: r, pct: pct(r, d.length) };
    }),
    /** Resposta de quem foi aquecido antes do Direct contra quem não foi. */
    aquecimento: (() => {
      const resp = (xs: Abordagem[]) => pct(xs.filter((a) => resultadoFinal(a, leads) !== "sem_resposta").length, xs.length);
      return { aquecidas: resp(directs.filter((a) => a.aquecida)), frias: resp(directs.filter((a) => !a.aquecida)) };
    })(),
  };
}
let seq = 0;
/** Nova abordagem registrada pela Social Seller, no relógio da demo. */
export function novaAbordagem(campos: Omit<Abordagem, "id" | "em">, agora: string = REGUA.agora): Abordagem {
  const perfil = campos.perfil.trim().replace(/^@+/, "");
  if (!perfil) throw new Error("Informe o @ do perfil.");
  if (!/^[a-z0-9._]{2,30}$/i.test(perfil)) throw new Error("O @ tem letras, números, ponto ou sublinhado, até 30 caracteres.");
  return { ...campos, perfil, id: `AB-N${++seq}-${Date.now().toString(36).slice(-4)}`, em: agora };
}

/* ---------- Funil do Direct (aba Social Seller) ---------- */
export const ETAPAS_SOCIAL: { id: ResultadoFinal; nome: string; detalhe: string }[] = [
  { id: "sem_resposta", nome: "Abordados", detalhe: "Ainda sem resposta" },
  { id: "respondeu", nome: "Responderam", detalhe: "Responderam a abordagem" },
  { id: "conversa", nome: "Em conversa", detalhe: "Conversa no Direct" },
  { id: "lead", nome: "Com a SDR", detalhe: "Preencheu o formulário e virou lead" },
  { id: "call", nome: "Call marcada", detalhe: "A SDR marcou a call" },
];
const ESPECIALIDADE_DO_SUFIXO: Record<string, string> = {
  ped: "Pediatria",
  derm: "Dermatologia",
  mfc: "Clínica médica ou MFC",
  gine: "Ginecologia e obstetrícia",
  endo: "Endocrinologia ou nutrologia",
};
const AREA_DO_SUFIXO: Record<string, string> = {
  cardio: "cardiologia",
  neuro: "neurologia",
  psiq: "psiquiatria",
  uro: "urologia",
  orto: "ortopedia",
};
/** Especialidade pelo fim do @ (fictício: dr.nome.sobrenome.cardio). */
export function especialidadeDoPerfil(perfil: string): { especialidade: string; area: string } {
  const fim = perfil.split(/[._]/).at(-1)?.toLowerCase() || "";
  if (ESPECIALIDADE_DO_SUFIXO[fim]) return { especialidade: ESPECIALIDADE_DO_SUFIXO[fim], area: ESPECIALIDADE_DO_SUFIXO[fim] };
  return { especialidade: "Outra especialidade", area: AREA_DO_SUFIXO[fim] ? `Outra (${AREA_DO_SUFIXO[fim]})` : "Não informada" };
}
/** Nome pelo @: tira dr/dra e a especialidade do fim. */
export function nomeDoPerfil(perfil: string): string {
  const partes = perfil.split(/[._]/).filter(Boolean);
  if (/^dra?$/i.test(partes[0] || "")) partes.shift();
  const fim = partes.at(-1)?.toLowerCase() || "";
  if (partes.length > 1 && (ESPECIALIDADE_DO_SUFIXO[fim] || AREA_DO_SUFIXO[fim] || fim === "med")) partes.pop();
  return (
    partes
      .slice(0, 2)
      .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
      .join(" ") || perfil
  );
}
export type CardSocial = {
  a: Abordagem;
  etapa: ResultadoFinal;
  lead?: Lead;
  nome: string;
  area: string;
  /** Horas sem mudança de quem respondeu ou está em conversa; null fora disso. */
  paradoHoras: number | null;
};
/** Abordagens da semana por etapa do funil, da mais recente para a mais antiga. */
export function funilSocial(abordagens: Abordagem[], leads: Lead[], agora: string = REGUA.agora) {
  const semana = abordagens.filter((a) => ms(a.em) <= ms(agora) && ms(a.em) > ms(agora) - 7 * DIA);
  const cards: CardSocial[] = semana.map((a) => {
    const etapa = resultadoFinal(a, leads);
    const desde = a.atualizada_em || a.em;
    return {
      a,
      etapa,
      lead: a.lead_id ? leads.find((l) => l.id === a.lead_id) : undefined,
      nome: nomeDoPerfil(a.perfil),
      area: especialidadeDoPerfil(a.perfil).area,
      paradoHoras: (etapa === "respondeu" || etapa === "conversa") && horas(desde, agora) > 24 ? Math.round(horas(desde, agora)) : null,
    };
  });
  return ETAPAS_SOCIAL.map((e) => ({
    ...e,
    cards: cards.filter((c) => c.etapa === e.id).sort((x, y) => ms(y.a.atualizada_em || y.a.em) - ms(x.a.atualizada_em || x.a.em)),
  }));
}
/** Respondeu e virou conversa: a Social Seller registra o que aconteceu no Direct. */
export function avancarAbordagem(a: Abordagem, para: "respondeu" | "conversa", agora: string = REGUA.agora): Abordagem {
  if (a.lead_id) throw new Error("Já virou lead: o resto acontece no CRM.");
  const ordem: ResultadoAbordagem[] = ["sem_resposta", "respondeu", "conversa"];
  if (ordem.indexOf(para) !== ordem.indexOf(a.resultado) + 1) throw new Error("Avance uma etapa por vez.");
  return { ...a, resultado: para, atualizada_em: agora };
}
/** A SDR com mais folga na capacidade recebe o lead da Social Seller. */
export const sdrComMaisFolga = (leads: Lead[]) => [...capacidades(leads)].sort((a, b) => b.folga - a.folga || a.sdr.localeCompare(b.sdr))[0].sdr;
export const refDoSocial = () => `ss_${SOCIAL_SELLER.codigo}`;
/**
 * Quem está em conversa preenche o formulário pelo link da Social Seller
 * (ref=ss_<código>) e vira lead da SDR com mais folga. Simulação do
 * formulário: nome e especialidade vêm do @, o resto a SDR colhe.
 */
export function passarParaSdr(a: Abordagem, leads: Lead[], agora: string = REGUA.agora): { seed: SeedLead; abordagem: Abordagem } {
  if (a.lead_id) throw new Error("Esta abordagem já virou lead.");
  if (a.resultado !== "conversa") throw new Error("Só quem está em conversa recebe o link do formulário.");
  const id = `SS-${a.id}`;
  if (leads.some((l) => l.id === id || (l.instagram && l.instagram === a.perfil))) throw new Error(`@${a.perfil} já é lead no CRM.`);
  const sdr = sdrComMaisFolga(leads);
  const ref = refDoSocial();
  const n = (Number(a.id.replace(/\D/g, "")) || 0) % 1000;
  const seed: SeedLead = {
    id,
    nome: nomeDoPerfil(a.perfil),
    especialidade: especialidadeDoPerfil(a.perfil).especialidade,
    cidade: "Não informada",
    origem: "Instagram orgânico",
    sub_origem: "Direct social seller",
    ref,
    instagram: a.perfil,
    sdr_id: sdr,
    telefone: `+55 00 90000-8${String(n).padStart(3, "0")}`,
    email: `${id.toLowerCase()}@example.invalid`,
    created_at: agora,
    funil: "principal",
    eventos: [
      {
        id: `${id}-E001`,
        lead_id: id,
        tipo: "entrada",
        em: agora,
        canal: "formulario",
        direcao: "interno",
        autor: { id: "sistema", nome: "Sistema", papel: "sistema" },
        texto: `Formulário preenchido pelo link da Social Seller (ref=${ref}) depois da conversa no Direct com @${a.perfil}. Origem: Instagram orgânico.`,
        payload: { ref, abordagem_id: a.id },
      },
    ],
  };
  return { seed, abordagem: { ...a, lead_id: id, atualizada_em: agora } };
}
