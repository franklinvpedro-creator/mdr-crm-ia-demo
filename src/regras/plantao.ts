/**
 * Plantão fora do horário e SLA da primeira resposta (reunião de 13/11).
 * Funções puras.
 *
 * Decisão do Pedro: fora do horário é depois das 17h. A SDR assume o lead em
 * até 3 min e chama em até 2 min; se não, o lead é redistribuído.
 * Propostas (validar): sábado entra no plantão; na janela de silêncio (21h às
 * 8h e domingo) não tem plantão, o lead espera o expediente no topo da fila.
 * Redistribuir = oferecer à próxima SDR com folga, que tem os mesmos 3 + 2 min.
 * Só quem assume vira dona do lead. Quando todas já tentaram, o lead fica no
 * topo da fila da manhã com a dona de entrada.
 * Autor: Pedro.
 */
import type { Evento, Lead, Regua } from "../modelo";
import { EQUIPE, REGUA } from "../config";
import { ms } from "./motor";
import { emSilencio } from "./prospeccao";
import { capacidadeDe, cargaDe } from "./trocas";

const MIN = 60000;
const FUSO = 3 * 3600000;
const local = (iso: string) => new Date(ms(iso) - FUSO);
export const horaDe = (iso: string) => {
  const d = local(iso);
  return d.getUTCHours() + d.getUTCMinutes() / 60;
};
export type Periodo = "comercial" | "plantao" | "silencio";
/** Em que período um momento cai: expediente, plantão (3 + 2) ou janela de silêncio. */
export function periodo(iso: string, r: Regua = REGUA): Periodo {
  if (emSilencio(iso, r)) return "silencio";
  const exp = r.expediente || { inicio: 8, fim: 17, dias: [1, 2, 3, 4, 5] };
  const dia = local(iso).getUTCDay();
  const h = horaDe(iso);
  if (exp.dias.includes(dia) && h >= exp.inicio && h < exp.fim) return "comercial";
  if (dia === 6 && !r.foraDoHorario?.sabado) return "silencio";
  return "plantao";
}
export const hhmm = (iso: string) => local(iso).toISOString().slice(11, 16);

/* ---------- SLA da primeira resposta ---------- */
export const SLA_MIN = 5;
export const AVISO_MIN = 3;
export type EstadoSla = { minutos: number; estado: "no_prazo" | "aviso" | "estourou"; texto: string };
/** Cronômetro do lead novo: aviso aos 3 min, estoura aos 5. */
export function slaPrimeiraResposta(desde: string, agora: string = REGUA.agora): EstadoSla {
  const minutos = Math.max(0, Math.floor((ms(agora) - ms(desde)) / MIN));
  if (minutos > SLA_MIN) return { minutos, estado: "estourou", texto: `estourou há ${minutos - SLA_MIN} min` };
  const faltam = SLA_MIN - minutos;
  return { minutos, estado: minutos >= AVISO_MIN ? "aviso" : "no_prazo", texto: faltam ? `faltam ${faltam} min` : "vence agora" };
}

/* ---------- Plantão 3 + 2 ---------- */
export type Passo = { em: string; texto: string };
export type EstadoPlantao = {
  lead: Lead;
  /** aguardando: ninguém assumiu ainda; assumido: falta chamar; atendido: chamou no prazo; fila_manha: todas tentaram. */
  estado: "aguardando" | "assumido" | "atendido" | "fila_manha";
  /** SDRs a quem o lead está oferecido agora. */
  oferecidoA: string[];
  responsavel: string | null;
  prazo: string | null;
  restanteMin: number | null;
  passos: Passo[];
  redistribuicoes: number;
};
const SDRS = () => EQUIPE.filter((e) => e.papel === "sdr").map((e) => e.id);
const primeiro = (id: string) => EQUIPE.find((e) => e.id === id)?.nome.split(" ")[0] || id;
const somar = (iso: string, min: number) => new Date(ms(iso) + min * MIN).toISOString();
const contatoSdr = (e: Evento) => e.autor.papel === "sdr" && e.direcao === "saida" && ["mensagem", "audio", "ligacao"].includes(e.tipo);

/**
 * Linha do tempo do plantão de um lead que chegou fora do horário. Null quando
 * o lead não chegou no plantão ou pediu para parar.
 */
export function estadoPlantao(l: Lead, leads: Lead[] = [l], agora: string = REGUA.agora, r: Regua = REGUA): EstadoPlantao | null {
  if (l.nao_contatar || periodo(l.created_at, r) !== "plantao") return null;
  const assumir = r.foraDoHorario?.assumirMin ?? 3,
    chamar = r.foraDoHorario?.contatoMin ?? 2;
  const claims = l.eventos.filter((e) => e.tipo === "plantao" && e.payload?.acao === "assumiu");
  const contatos = l.eventos.filter(contatoSdr);
  const tentaram = new Set<string>();
  const passos: Passo[] = [{ em: l.created_at, texto: `Chegou às ${hhmm(l.created_at)}, fora do horário: oferecido a todas as SDRs.` }];
  let oferta: string[] = SDRS();
  let inicio = l.created_at;
  let redistribuicoes = 0;
  const folga = (id: string) => capacidadeDe(id, r) - cargaDe(leads, id);
  const proxima = () =>
    SDRS()
      .filter((s) => !tentaram.has(s))
      .sort((a, b) => folga(b) - folga(a))[0] || null;
  for (let guarda = 0; guarda < 10; guarda++) {
    const prazoAssumir = somar(inicio, assumir);
    const claim = claims.find((c) => ms(c.em) >= ms(inicio) && ms(c.em) <= ms(prazoAssumir) && oferta.includes(c.autor.id));
    if (claim) {
      const quem = claim.autor.id;
      const prazoChamar = somar(claim.em, chamar);
      passos.push({ em: claim.em, texto: `${primeiro(quem)} assumiu às ${hhmm(claim.em)}.` });
      const chamou = contatos.find((c) => c.autor.id === quem && ms(c.em) >= ms(claim.em) && ms(c.em) <= ms(prazoChamar));
      if (chamou) {
        passos.push({ em: chamou.em, texto: `${primeiro(quem)} chamou às ${hhmm(chamou.em)}, dentro do prazo.` });
        return { lead: l, estado: "atendido", oferecidoA: [], responsavel: quem, prazo: null, restanteMin: null, passos, redistribuicoes };
      }
      if (ms(agora) <= ms(prazoChamar))
        return { lead: l, estado: "assumido", oferecidoA: [quem], responsavel: quem, prazo: prazoChamar, restanteMin: Math.max(0, Math.ceil((ms(prazoChamar) - ms(agora)) / MIN)), passos, redistribuicoes };
      tentaram.add(quem);
      const prox = proxima();
      passos.push({ em: prazoChamar, texto: `${primeiro(quem)} não chamou em ${chamar} min${prox ? `: oferecido à ${primeiro(prox)}` : ""}.` });
      if (!prox) break;
      redistribuicoes++;
      oferta = [prox];
      inicio = prazoChamar;
      continue;
    }
    // Contato direto, sem assumir (a SDR chamou antes de clicar): conta como atendido.
    const direto = contatos.find((c) => ms(c.em) >= ms(inicio) && ms(c.em) <= ms(prazoAssumir));
    if (direto) {
      passos.push({ em: direto.em, texto: `${primeiro(direto.autor.id)} chamou às ${hhmm(direto.em)}.` });
      return { lead: l, estado: "atendido", oferecidoA: [], responsavel: direto.autor.id, prazo: null, restanteMin: null, passos, redistribuicoes };
    }
    if (ms(agora) <= ms(prazoAssumir))
      return { lead: l, estado: "aguardando", oferecidoA: oferta, responsavel: null, prazo: prazoAssumir, restanteMin: Math.max(0, Math.ceil((ms(prazoAssumir) - ms(agora)) / MIN)), passos, redistribuicoes };
    // Oferta para todas sem resposta: vai para a SDR com mais folga. Oferta para uma: ela já tentou.
    if (oferta.length === 1) tentaram.add(oferta[0]);
    const prox = proxima();
    passos.push({
      em: prazoAssumir,
      texto: `${oferta.length > 1 ? "Ninguém assumiu" : `${primeiro(oferta[0])} não assumiu`} em ${assumir} min${prox ? `: oferecido à ${primeiro(prox)}` : ""}.`,
    });
    if (!prox) break;
    redistribuicoes++;
    oferta = [prox];
    inicio = prazoAssumir;
  }
  passos.push({ em: agora, texto: "Todas tentaram: o lead fica no topo da fila da manhã." });
  return { lead: l, estado: "fila_manha", oferecidoA: [], responsavel: null, prazo: null, restanteMin: null, passos, redistribuicoes };
}
/** Leads do plantão de hoje (chegaram fora do horário e ainda não foram resolvidos ou foram há pouco). */
export function plantao(leads: Lead[], agora: string = REGUA.agora, r: Regua = REGUA) {
  const hoje = local(agora).toISOString().slice(0, 10);
  return leads
    .filter((l) => local(l.created_at).toISOString().slice(0, 10) === hoje)
    .map((l) => estadoPlantao(l, leads, agora, r))
    .filter((x): x is EstadoPlantao => !!x)
    .sort((a, b) => ms(a.lead.created_at) - ms(b.lead.created_at));
}
/** Resumo para o painel: assumidos no prazo e redistribuídos. */
export function resumoPlantao(leads: Lead[], agora: string = REGUA.agora, r: Regua = REGUA) {
  const itens = leads.map((l) => estadoPlantao(l, leads, agora, r)).filter((x): x is EstadoPlantao => !!x);
  return {
    total: itens.length,
    atendidos: itens.filter((x) => x.estado === "atendido").length,
    redistribuidos: itens.filter((x) => x.redistribuicoes > 0).length,
    filaManha: itens.filter((x) => x.estado === "fila_manha").length,
    abertos: itens.filter((x) => x.estado === "aguardando" || x.estado === "assumido").length,
  };
}
