/**
 * Prospecção: fila de execução do dia, tentativa N de M, canal de hoje,
 * importação de lista (CSV), sinais de lead quente, janela de silêncio e
 * metas do dia. Funções puras, sem rede.
 * Autor: Pedro.
 */
import type { Evento, Lead, Regua, SeedLead } from "../modelo";
import { EQUIPE, REGUA } from "../config";
import { fatosEfetivos, ms } from "./motor";
import { followups } from "./metricas";
import { cadenciaDoLead, scriptDaEtapaCadencia, type Cadencia } from "./cadencias";
import { aprovados, varianteParaLead, type Canal, type Script } from "./scripts";
import { origemDoLead } from "./origem";
import { sinaisInstagram } from "./quentes-insta";
import { estadoSinal } from "./sinal";

const FUSO = "America/Fortaleza";
const ENCERRADAS = ["vendido", "perdido", "desqualificado", "agora_nao", "banco", "nao_contatar"];
const diaLocal = (iso: string) => new Date(ms(iso) - 3 * 3600000).toISOString().slice(0, 10);
export const mesmoDia = (a: string, b: string) => diaLocal(a) === diaLocal(b);
const horaLocal = (iso: string) => Number(new Date(iso).toLocaleTimeString("en-GB", { timeZone: FUSO, hour12: false }).slice(0, 2));

export type ItemFila = {
  lead: Lead;
  tipo: "abertura" | "followup";
  /** Dia da cadência (null na abertura). */
  dia: number | null;
  nome: string;
  tentativa: number;
  total: number;
  canal: Canal;
  /** Script aprovado sugerido. */
  script_id: string | null;
  lista: string;
  horario: string;
  atrasado: boolean;
  ultima: boolean;
  cadencia: Cadencia | null;
  /** Já feito hoje pela fila, e o resultado marcado depois. */
  feito: boolean;
  resultado: "respondeu" | "sem_resposta" | null;
  /** Veio de outra SDR pela troca automática (reunião de 13/11). */
  retomada?: { de: string; texto: string };
  /** Desistiu do sinal: tarefa de recuperação (reunião de 13/11). */
  recuperacao?: boolean;
};

/** Primeiro script aprovado de abertura que combina com a origem. */
function aberturaPara(l: Lead, scripts: Script[], c: Cadencia | null): string | null {
  const ok = aprovados(scripts);
  if (/indica/i.test(l.origem)) {
    const ind = ok.find((s) => s.categoria === "abertura" && s.canal !== "ligacao" && /indica/i.test(s.titulo + s.tags.join(" ")));
    if (ind) return ind.id;
  }
  const daCad = c?.abertura ? scriptDaEtapaCadencia(c.abertura, scripts) : null;
  if (daCad) return daCad.id;
  const base = ok.find((s) => s.categoria === "abertura" && s.canal === "mensagem");
  // Reunião de 13/11: variantes A/B/C aprovadas se revezam por lead.
  return base ? varianteParaLead(scripts, base, l.id).id : null;
}

/** O que foi feito hoje pela fila e o que veio depois (respondeu ou sem resposta). */
function feitoHoje(l: Lead, agora: string) {
  const hoje = l.eventos.filter((e) => e.payload?.fila && mesmoDia(e.em, agora) && ms(e.em) <= ms(agora));
  const acao = [...hoje].reverse().find((e) => e.autor.papel === "sdr" && ["mensagem", "ligacao", "audio"].includes(e.tipo));
  if (!acao) return null;
  const depois = hoje.filter((e) => ms(e.em) >= ms(acao.em) && e.id !== acao.id);
  const resultado = depois.some((e) => e.autor.papel === "lead")
    ? ("respondeu" as const)
    : depois.some((e) => e.tipo === "cadencia" && e.payload?.sem_resposta)
      ? ("sem_resposta" as const)
      : null;
  return { acao, resultado };
}

/**
 * Fila do dia: uma linha por lead com ação devida hoje (primeiro contato ou
 * follow-up da cadência) e as que a fila já fez hoje. Não contatar e etapas
 * encerradas ficam de fora.
 */
export function filaDoDia(leads: Lead[], scripts: Script[], agora: string = REGUA.agora, r: Regua = REGUA, cadencias?: Cadencia[]): ItemFila[] {
  const out: ItemFila[] = [];
  for (const l of leads) {
    if (l.nao_contatar) continue;
    const c = cadenciaDoLead(l, cadencias);
    const total = 1 + (c?.etapas.length ?? r.cadencia.length);
    const lista = l.lista || l.origem;
    const feito = feitoHoje(l, agora);
    // Desistiu do sinal: a SDR dona tenta recuperar (reunião de 13/11).
    if (estadoSinal(l, agora)?.estado === "desistiu") {
      out.push({
        lead: l,
        tipo: "followup",
        dia: null,
        nome: "Recuperar sinal",
        tentativa: 1,
        total: 1,
        canal: "mensagem",
        script_id: aprovados(scripts).find((s) => s.tags?.includes("sinal"))?.id || null,
        lista,
        horario: "",
        atrasado: true,
        ultima: true,
        cadencia: c,
        feito: !!feito,
        resultado: feito?.resultado ?? null,
        recuperacao: true,
      });
      continue;
    }
    // Troca de SDR: a nova SDR retoma o lead antes de recomeçar a cadência.
    const troca = l.eventos.filter((e) => e.tipo === "troca_sdr" && !e.payload?.banco).at(-1);
    if (troca && !ENCERRADAS.includes(l.etapa)) {
      const chamou = l.eventos.some(
        (e) => ms(e.em) >= ms(troca.em) && e.autor.papel === "sdr" && e.direcao === "saida" && ["mensagem", "audio", "ligacao"].includes(e.tipo),
      );
      if (!chamou && !feito) {
        const de = (troca.payload?.de as string) || "";
        const nomeDe = EQUIPE.find((x) => x.id === de)?.nome.split(" ")[0] || "outra SDR";
        const retomar = aprovados(scripts).find((s) => s.id === "s-reengajamento-banco") || null;
        out.push({
          lead: l,
          tipo: "abertura",
          dia: null,
          nome: `Retomada: veio da ${nomeDe}`,
          tentativa: 1,
          total,
          canal: "mensagem",
          script_id: retomar?.id || aberturaPara(l, scripts, c),
          lista,
          horario: "",
          atrasado: false,
          ultima: false,
          cadencia: c,
          feito: false,
          resultado: null,
          retomada: { de, texto: troca.texto },
        });
        continue;
      }
    }
    if (!l.primeiro_contato) {
      if (ENCERRADAS.includes(l.etapa)) continue;
      out.push({
        lead: l,
        tipo: "abertura",
        dia: null,
        nome: "Primeiro contato",
        tentativa: 1,
        total,
        canal: c?.abertura?.canal || "mensagem",
        script_id: aberturaPara(l, scripts, c),
        lista,
        horario: c?.abertura?.horario || "",
        atrasado: !mesmoDia(l.created_at, agora),
        ultima: false,
        cadencia: c,
        feito: false,
        resultado: null,
      });
      continue;
    }
    const fu = followups(l, { ...r, agora }, false, c).find((x) => x.devido && !x.feito);
    if (fu && !feito) {
      out.push({
        lead: l,
        tipo: "followup",
        dia: fu.dia,
        nome: fu.nome,
        tentativa: 2 + fu.indice,
        total: 1 + fu.total,
        canal: fu.canal,
        script_id: scriptDaEtapaCadencia(fu, scripts)?.id || null,
        lista,
        horario: fu.horario,
        atrasado: !mesmoDia(fu.em, agora),
        ultima: fu.ultima,
        cadencia: c,
        feito: false,
        resultado: null,
      });
      continue;
    }
    if (feito) {
      const p = feito.acao.payload || {};
      const fus = followups(l, { ...r, agora }, true, c);
      const etapa = p.followup_dia !== undefined ? fus.find((x) => x.dia === p.followup_dia) : undefined;
      out.push({
        lead: l,
        tipo: p.followup_dia !== undefined ? "followup" : "abertura",
        dia: p.followup_dia ?? null,
        nome: etapa?.nome || (p.followup_dia !== undefined ? `Follow-up D${p.followup_dia}` : "Primeiro contato"),
        tentativa: etapa ? 2 + etapa.indice : 1,
        total: etapa ? 1 + etapa.total : total,
        canal: feito.acao.tipo === "ligacao" ? "ligacao" : "mensagem",
        script_id: p.script_id || null,
        lista,
        horario: etapa?.horario || "",
        atrasado: false,
        ultima: !!etapa?.ultima,
        cadencia: c,
        feito: true,
        resultado: feito.resultado,
      });
    }
  }
  // Lead novo de hoje sem resposta sobe para o topo, quem espera mais primeiro.
  const novoHoje = (x: ItemFila) => x.tipo === "abertura" && !x.feito && !x.retomada && mesmoDia(x.lead.created_at, agora);
  // Lead novo de hoje primeiro (SLA de 5 min), depois quem veio de outra SDR.
  const peso = (x: ItemFila) => (novoHoje(x) ? -2 : x.retomada && !x.feito ? -1 : x.feito ? 2 : x.atrasado ? 0 : 1);
  return out.sort(
    (a, b) =>
      peso(a) - peso(b) ||
      (novoHoje(a) && novoHoje(b) ? ms(a.lead.created_at) - ms(b.lead.created_at) : 0) ||
      (a.horario || "99").localeCompare(b.horario || "99") ||
      ms(a.lead.created_at) - ms(b.lead.created_at),
  );
}
export const contagemDoDia = (fila: ItemFila[]) => ({ feitos: fila.filter((x) => x.feito).length, total: fila.length });

/* ---------- Janela de silêncio ---------- */
/** Não sugerir envio entre 21h e 8h nem no domingo (configurável na régua). */
export function emSilencio(agora: string = REGUA.agora, r: Regua = REGUA): boolean {
  const j = r.janelaSilencio;
  if (!j) return false;
  const h = horaLocal(agora);
  const dom = new Date(ms(agora) - 3 * 3600000).getUTCDay() === 0;
  return (j.domingo && dom) || h >= j.inicio || h < j.fim;
}

/* ---------- Metas do dia (sem ranking) ---------- */
export function metasDoDia(leads: Lead[], sdrId: string, agora: string = REGUA.agora, r: Regua = REGUA) {
  const m = r.metasDia || { primeiros_contatos: 12, followups: 20, inicioExpediente: 8, fimExpediente: 18 };
  const meus = leads.filter((l) => l.sdr_id === sdrId);
  const primeiros = meus.filter((l) => l.primeiro_contato && mesmoDia(l.primeiro_contato, agora)).length;
  const fus = meus.flatMap((l) => l.eventos).filter((e) => e.autor.papel === "sdr" && e.payload?.followup_dia !== undefined && mesmoDia(e.em, agora)).length;
  const h = horaLocal(agora) + new Date(agora).getMinutes() / 60;
  const passou = Math.min(1, Math.max(0, (h - m.inicioExpediente) / (m.fimExpediente - m.inicioExpediente)));
  const ritmo = (feito: number, meta: number) => {
    const esperado = Math.round(meta * passou);
    return { feito, meta, faltam: Math.max(0, meta - feito), esperado, noRitmo: feito >= esperado };
  };
  return { primeiros: ritmo(primeiros, m.primeiros_contatos), followups: ritmo(fus, m.followups) };
}

/* ---------- Lead quente ---------- */
const RE_COMPRA = /(quanto custa|qual (o )?valor|qual (o )?preço|valores|que horas|qual hor[áa]rio|hor[áa]rio|pode ser (segunda|terça|quarta|quinta|sexta|amanhã)|amanhã (de|à|às)|quando (a gente|podemos) conversar)/i;
/** Sinais de compra; o lead é quente com dois ou mais. */
export function sinaisQuente(l: Lead): string[] {
  if (l.nao_contatar || ENCERRADAS.includes(l.etapa)) return [];
  const out: string[] = [];
  const ev = l.eventos;
  for (let i = 1; i < ev.length; i++) {
    const e = ev[i];
    if (e.autor.papel !== "lead" || e.direcao !== "entrada") continue;
    const sdr = [...ev.slice(0, i)].reverse().find((x) => x.autor.papel === "sdr" && x.direcao === "saida");
    if (sdr && ms(e.em) - ms(sdr.em) <= 5 * 60000) {
      out.push("Respondeu em até 5 minutos");
      break;
    }
  }
  const f = fatosEfetivos(l);
  const bant = f ? Object.values(f.bant).filter((b) => b.status === "colhido").length : 0;
  if (bant >= 3) out.push(`BANT com ${bant} de 4`);
  if (ev.some((e) => e.autor.papel === "lead" && ["mensagem", "audio"].includes(e.tipo) && RE_COMPRA.test(e.texto)))
    out.push("Perguntou valor ou horário");
  if (l.calls.some((c) => c.decisor_confirmado) || (f?.decisores || []).some((d) => d.vai_estar_na_call === "sim"))
    out.push("Decisor confirmado");
  // Sinal do Instagram (ligado pelo @): o mais forte, com o motivo.
  const insta = sinaisInstagram(l)[0];
  if (insta) out.push(`Instagram: ${insta.motivo}`);
  return out;
}
export const quente = (l: Lead) => sinaisQuente(l).length >= 2;

/* ---------- Horário em que o lead responde ---------- */
export function horarioDeResposta(l: Lead): { periodo: string; ligar: string } | null {
  const hs = l.eventos.filter((e) => e.autor.papel === "lead" && ["mensagem", "audio"].includes(e.tipo)).map((e) => horaLocal(e.em));
  if (hs.length < 2) return null;
  const faixa = (h: number) => (h < 12 ? "manha" : h < 18 ? "tarde" : "noite");
  const cont: Record<string, number> = { manha: 0, tarde: 0, noite: 0 };
  for (const h of hs) cont[faixa(h)]++;
  const top = Object.entries(cont).sort((a, b) => b[1] - a[1])[0][0];
  const nome = { manha: "de manhã", tarde: "à tarde", noite: "à noite" }[top]!;
  const ligar = { manha: "entre 9h e 11h", tarde: "entre 14h e 17h", noite: "entre 18h e 20h" }[top]!;
  return { periodo: `Costuma responder ${nome}`, ligar: `Melhor horário para ligar: ${ligar}` };
}

/* ---------- Importação de lista ---------- */
export type LinhaCsv = { nome: string; whatsapp: string; especialidade: string; cidade: string; origem: string };
const norm = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
function separar(linha: string, sep: string) {
  const out: string[] = [];
  let atual = "",
    aspas = false;
  for (const ch of linha) {
    if (ch === '"') aspas = !aspas;
    else if (ch === sep && !aspas) {
      out.push(atual.trim());
      atual = "";
    } else atual += ch;
  }
  out.push(atual.trim());
  return out;
}
/** Lê CSV com cabeçalho (vírgula ou ponto e vírgula). */
export function lerCsv(texto: string): LinhaCsv[] {
  const linhas = texto.replace(/^﻿/, "").split(/\r?\n/).filter((x) => x.trim() && !x.trim().startsWith("#"));
  if (!linhas.length) throw new Error("Arquivo vazio.");
  const sep = (linhas[0].match(/;/g) || []).length > (linhas[0].match(/,/g) || []).length ? ";" : ",";
  const cab = separar(linhas[0], sep).map(norm);
  const idx = (...nomes: string[]) => cab.findIndex((c) => nomes.includes(c));
  const col = {
    nome: idx("nome", "name"),
    whatsapp: idx("whatsapp", "telefone", "celular", "fone"),
    especialidade: idx("especialidade"),
    cidade: idx("cidade"),
    origem: idx("origem", "fonte"),
  };
  if (col.nome < 0 || col.whatsapp < 0) throw new Error("O CSV precisa das colunas nome e whatsapp.");
  return linhas.slice(1).map((l) => {
    const c = separar(l, sep);
    const v = (i: number) => (i >= 0 ? c[i] || "" : "");
    return { nome: v(col.nome), whatsapp: v(col.whatsapp), especialidade: v(col.especialidade), cidade: v(col.cidade), origem: v(col.origem) };
  });
}
/** DDDs em uso no Brasil. */
const DDDS = new Set(
  "11 12 13 14 15 16 17 18 19 21 22 24 27 28 31 32 33 34 35 37 38 41 42 43 44 45 46 47 48 49 51 53 54 55 61 62 63 64 65 66 67 68 69 71 73 74 75 77 79 81 82 83 84 85 86 87 88 89 91 92 93 94 95 96 97 98 99"
    .split(" ")
    .map(Number),
);
export const soDigitos = (t: string) => t.replace(/\D/g, "");
/** Valida celular: DDI 55, DDD válido e 9º dígito. Aceita sem o 55. */
export function validarTelefone(t: string): { ok: true; e164: string; exibir: string } | { ok: false; motivo: string } {
  let d = soDigitos(t);
  if (d.length === 11) d = "55" + d;
  if (d.length !== 13) return { ok: false, motivo: "Celular precisa de DDI 55, DDD e 9 dígitos" };
  if (!d.startsWith("55")) return { ok: false, motivo: "DDI diferente de 55" };
  const ddd = Number(d.slice(2, 4));
  if (!DDDS.has(ddd)) return { ok: false, motivo: `DDD ${d.slice(2, 4)} não existe` };
  if (d[4] !== "9") return { ok: false, motivo: "Falta o 9º dígito do celular" };
  return { ok: true, e164: "+" + d, exibir: `+55 ${d.slice(2, 4)} ${d.slice(4, 9)}-${d.slice(9)}` };
}
export type RelatorioLinha = {
  linha: number;
  nome: string;
  whatsapp: string;
  status: "ok" | "invalido" | "duplicado_arquivo" | "ja_existe";
  motivo: string;
  sdr_id?: string;
};
/**
 * Prepara os leads da lista: valida telefone, remove duplicados do arquivo,
 * avisa quando o número já existe na base e distribui a SDR (escolha ou rodízio).
 */
export function prepararLista(
  linhas: LinhaCsv[],
  opts: { nomeLista: string; sdr: string; existentes: Lead[]; agora?: string; cadencia_id?: string; origem?: string },
): { seeds: SeedLead[]; relatorio: RelatorioLinha[] } {
  const agora = opts.agora || REGUA.agora;
  // Lead sem origem não salva: a SDR escolhe a origem da lista.
  const daLista = origemDoLead({ origem_lista: opts.origem });
  if (!daLista) throw new Error("Escolha a origem da lista antes de importar.");
  const naBase = new Map(opts.existentes.map((l) => [soDigitos(l.telefone).replace(/^(?!55)/, "55"), l]));
  const vistos = new Set<string>();
  const sdrs = EQUIPE.filter((s) => s.papel === "sdr");
  const carga = new Map(sdrs.map((s) => [s.id, opts.existentes.filter((l) => l.sdr_id === s.id && !l.primeiro_contato).length]));
  const seeds: SeedLead[] = [];
  const relatorio: RelatorioLinha[] = [];
  const prefixo = norm(opts.nomeLista).replace(/[^a-z0-9]+/g, "").slice(0, 6).toUpperCase() || "LISTA";
  linhas.forEach((row, i) => {
    const base = { linha: i + 2, nome: row.nome || "(sem nome)", whatsapp: row.whatsapp };
    const d = soDigitos(row.whatsapp);
    const chave = d.length === 11 ? "55" + d : d;
    const existente = naBase.get(chave);
    if (existente) return relatorio.push({ ...base, status: "ja_existe", motivo: `Já está na base: ${existente.nome} (${existente.id})` });
    const tel = validarTelefone(row.whatsapp);
    if (!tel.ok) return relatorio.push({ ...base, status: "invalido", motivo: tel.motivo });
    if (!row.nome.trim()) return relatorio.push({ ...base, status: "invalido", motivo: "Sem nome" });
    if (vistos.has(tel.e164)) return relatorio.push({ ...base, status: "duplicado_arquivo", motivo: "Telefone repetido no arquivo" });
    vistos.add(tel.e164);
    let sdr = opts.sdr;
    if (sdr === "rodizio") {
      sdr = [...carga.entries()].sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]))[0][0];
      carga.set(sdr, (carga.get(sdr) || 0) + 1);
    }
    const id = `${prefixo}-${String(seeds.length + 1).padStart(3, "0")}`;
    // A coluna origem do CSV só vale se estiver na lista fechada; senão, vale a da lista.
    const daLinha = origemDoLead({ origem_lista: row.origem.trim() });
    const origem = (daLinha || daLista).origem;
    const entrada: Evento = {
      id: `${id}-E001`,
      lead_id: id,
      tipo: "entrada",
      em: agora,
      canal: "formulario",
      direcao: "interno",
      autor: { id: "sistema", nome: "Sistema", papel: "sistema" },
      texto: `Lead importado da lista ${opts.nomeLista}.`,
      payload: { lista: opts.nomeLista, ...(opts.cadencia_id ? { cadencia_id: opts.cadencia_id } : {}) },
    };
    seeds.push({
      id,
      nome: row.nome.trim(),
      especialidade: row.especialidade.trim() || "Não informada",
      cidade: row.cidade.trim() || "Não informada",
      origem,
      sdr_id: sdr,
      telefone: tel.exibir,
      email: `${id.toLowerCase()}@example.invalid`,
      created_at: agora,
      funil: "principal",
      lista: opts.nomeLista,
      sub_origem: opts.nomeLista,
      eventos: [entrada],
    });
    relatorio.push({ ...base, status: "ok", motivo: "Pronto para importar", sdr_id: sdr });
  });
  return { seeds, relatorio };
}
