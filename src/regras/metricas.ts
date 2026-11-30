import type { Lead, Regua } from "../modelo";
import { ETAPAS, EQUIPE, REGUA } from "../config";
import { ms, horas, fatosEfetivos } from "./motor";
import { cadenciaDoLead, etapasOrdenadas, type Cadencia, type EtapaCadencia } from "./cadencias";
export type Filtros = {
  sdr: string;
  origem: string;
  periodo: "hoje" | "7dias" | "semana" | "30dias";
  funil: string;
  busca?: string;
  etapa?: string;
};
export const filtrosIniciais: Filtros = {
  sdr: "todos",
  origem: "todas",
  periodo: "30dias",
  funil: "todos",
  busca: "",
};
export function inicioPeriodo(agora: string, periodo: string) {
  if (periodo === "hoje") return agora.slice(0, 10) + "T00:00:00-03:00";
  if (periodo === "7dias") return new Date(ms(agora) - 7 * 86400000).toISOString();
  if (periodo === "semana") {
    const local = new Date(ms(agora) - 3 * 3600000);
    const dow = local.getUTCDay();
    local.setUTCDate(local.getUTCDate() - ((dow + 6) % 7));
    local.setUTCHours(3, 0, 0, 0);
    return local.toISOString();
  }
  return new Date(ms(agora) - 30 * 86400000).toISOString();
}
export const noPeriodo = (data: string, de: string, ate: string) =>
  ms(data) >= ms(de) && ms(data) <= ms(ate);
export const nomePeriodo = (periodo: Filtros["periodo"]) => ({ hoje: "Hoje", "7dias": "Últimos 7 dias", semana: "Esta semana", "30dias": "Últimos 30 dias" })[periodo];
const normalizarBusca = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase().trim();
export function correspondeAoRecorte(l: Lead, f: Filtros) {
  return (f.sdr === "todos" || l.sdr_id === f.sdr) &&
    (f.origem === "todas" || l.origem === f.origem) &&
    (f.funil === "todos" || l.funil === f.funil) &&
    (!f.etapa || f.etapa === "todas" || l.etapa === f.etapa) &&
    (!f.busca?.trim() || normalizarBusca(`${l.nome} ${l.especialidade} ${l.cidade} ${l.id}`).includes(normalizarBusca(f.busca)));
}
export function filtrar(leads: Lead[], f: Filtros, r: Regua = REGUA) {
  const de = inicioPeriodo(r.agora, f.periodo);
  return leads.filter(
    (l) =>
      noPeriodo(l.created_at, de, r.agora) &&
      correspondeAoRecorte(l, f),
  );
}
export const mediana = (valores: number[]) => {
  if (!valores.length) return null;
  const v = [...valores].sort((a, b) => a - b),
    i = Math.floor(v.length / 2);
  return v.length % 2 ? v[i] : (v[i - 1] + v[i]) / 2;
};
export const percentual = (n: number, d: number) => (d ? (100 * n) / d : null);
export const parado = (l: Lead, r: Regua = REGUA) =>
  ![
    "vendido",
    "perdido",
    "desqualificado",
    "banco",
    "agora_nao",
    "nao_contatar",
  ].includes(l.etapa) &&
  horas(l.ultimo_contato || l.created_at, r.agora) > r.paradoHoras;
export const contatos = (l: Lead) =>
  l.eventos.filter(
    (e) =>
      e.direcao === "saida" &&
      ["mensagem", "audio", "ligacao"].includes(e.tipo),
  ).length;
const ENCERRADAS = ["vendido", "perdido", "desqualificado", "agora_nao", "banco", "nao_contatar"];
/** Último contato da SDR com o lead (mensagem, áudio ou ligação de saída). */
export const ultimoContatoSdr = (l: Lead): string | null =>
  l.eventos
    .filter(
      (e) =>
        e.autor.papel === "sdr" &&
        e.direcao === "saida" &&
        ["mensagem", "audio", "ligacao"].includes(e.tipo),
    )
    .at(-1)?.em || null;
/**
 * Dias sem a SDR chamar o lead (reunião de 13/11). Conta do último contato da
 * SDR ou, se ela nunca chamou, da entrada do lead. Lead encerrado ou que pediu
 * para parar não entra: devolve null.
 */
export function diasSemContatoSdr(l: Lead, r: Regua = REGUA): number | null {
  if (l.nao_contatar || ENCERRADAS.includes(l.etapa)) return null;
  return Math.max(0, horas(ultimoContatoSdr(l) || l.created_at, r.agora) / 24);
}
/** Filtro "7 dias sem chamar": lead aberto sem contato da SDR há N dias ou mais. */
export const semContatoSdr = (l: Lead, r: Regua = REGUA) => {
  const d = diasSemContatoSdr(l, r);
  return d !== null && d >= (r.semContatoDias ?? 7);
};
export type Followup = {
  lead: string;
  dia: number;
  em: string;
  devido: boolean;
  feito: boolean;
  canal: EtapaCadencia["canal"];
  script_id: string | null;
  nome: string;
  horario: string;
  /** Posição na cadência (0 = primeira etapa) e total de etapas. */
  indice: number;
  total: number;
  ultima: boolean;
  cadencia_id: string | null;
};
/**
 * Follow-ups do lead pela cadência dele (src/dados/cadencias.json). Sem
 * cadência, vale a régua (cadencia em regua.json). A contagem começa na
 * última mensagem do lead, no primeiro contato ou, na cadência de no-show,
 * na marcação do no-show. Resposta do lead recomeça a contagem: é a pausa.
 */
export function followups(
  l: Lead,
  r: Regua = REGUA,
  incluirEncerrados = false,
  cad?: Cadencia | null,
): Followup[] {
  if (!l.primeiro_contato || l.nao_contatar || (!incluirEncerrados && ENCERRADAS.includes(l.etapa)))
    return [];
  const c = cad === undefined ? cadenciaDoLead(l) : cad;
  const etapas: EtapaCadencia[] = c
    ? etapasOrdenadas(c)
    : r.cadencia.map((d) => ({
        id: `regua-d${d}`,
        dia: d,
        nome: `Follow-up D${d}`,
        canal: "mensagem" as const,
        script_id: null,
        horario: "",
      }));
  let inicio =
    l.eventos
      .filter(
        (e) =>
          e.direcao === "entrada" && ["mensagem", "audio"].includes(e.tipo),
      )
      .at(-1)?.em || l.primeiro_contato;
  // Troca de SDR (reunião de 13/11): a nova SDR recomeça a cadência.
  const troca = l.eventos.filter((e) => e.tipo === "troca_sdr" && !e.payload?.banco).at(-1)?.em;
  if (troca && ms(troca) > ms(inicio)) inicio = troca;
  if (c?.gatilho === "no_show") {
    const ns = l.calls
      .filter((x) => x.status === "no_show" && x.marcada_em)
      .map((x) => x.marcada_em!)
      .sort((a, b) => ms(a) - ms(b))
      .at(-1);
    if (ns && ms(ns) > ms(inicio)) inicio = ns;
  }
  const fim = l.historico.find((h) => ENCERRADAS.includes(h.para))?.em;
  return etapas
    .map((e, i) => {
      const em = new Date(ms(inicio) + e.dia * 86400000).toISOString();
      return {
        lead: l.id,
        dia: e.dia,
        em,
        devido: ms(em) <= ms(r.agora),
        feito: l.eventos.some(
          (x) => x.payload?.followup_dia === e.dia && ms(x.em) >= ms(inicio),
        ),
        canal: e.canal,
        script_id: e.script_id,
        nome: e.nome,
        horario: e.horario,
        indice: i,
        total: etapas.length,
        ultima: i === etapas.length - 1,
        cadencia_id: c?.id || null,
      };
    })
    .filter((x) => !fim || ms(x.em) <= ms(fim));
}
export function pendenciasGestor(leads: Lead[], r: Regua = REGUA) {
  const local = new Date(ms(r.agora) - 3 * 3600000);
  return leads.flatMap((l) => {
    const rows: { lead: Lead; tipo: string; texto: string; callId?: string }[] =
      [];
    for (const c of l.calls) {
      const diaLocal = new Date(ms(c.inicio) - 3 * 3600000)
          .toISOString()
          .slice(0, 10),
        hoje = local.toISOString().slice(0, 10);
      if (
        c.status === "agendada" &&
        ms(c.inicio) < ms(r.agora) &&
        (diaLocal < hoje || local.getUTCHours() >= r.corteHora)
      )
        rows.push({
          lead: l,
          tipo: "call",
          texto: "Call sem marcação após o corte das 18h",
          callId: c.id,
        });
    }
    if (l.sugestao && horas(l.sugestao.em, r.agora) >= 24)
      rows.push({
        lead: l,
        tipo: "sugestao",
        texto: "Sugestão sem resposta há mais de 24h",
      });
    return rows;
  });
}
export function semaforo(
  chave: string,
  valor: number | null,
  r: Regua = REGUA,
): "verde" | "amarelo" | "vermelho" | "neutro" {
  if (valor === null) return "neutro";
  const t = r.limiares[chave];
  if (!t) return "neutro";
  if (chave === "noshow")
    return valor < t.verde
      ? "verde"
      : valor <= t.amarelo
        ? "amarelo"
        : "vermelho";
  return t.sentido === "maior"
    ? valor >= t.verde
      ? "verde"
      : valor >= t.amarelo
        ? "amarelo"
        : "vermelho"
    : valor <= t.verde
      ? "verde"
      : valor <= t.amarelo
        ? "amarelo"
        : "vermelho";
}
export function painel(leads: Lead[], f: Filtros, r: Regua = REGUA, cadencias?: Cadencia[]) {
  const base = filtrar(leads, f, r),
    de = inicioPeriodo(r.agora, f.periodo);
  const funil = ETAPAS.map((etapa, i) => {
    const alcancaram = base.filter((l) =>
      l.historico.some((h) => h.para === etapa.id),
    );
    const tempos = alcancaram.flatMap((l) => {
      const entrada = l.historico.find((h) => h.para === etapa.id)!;
      const saida = l.historico.find(
        (h) => ms(h.em) > ms(entrada.em) && h.de === etapa.id,
      );
      return saida ? [horas(entrada.em, saida.em)] : [];
    });
    return {
      ...etapa,
      entraram: alcancaram.length,
      passaram: 0,
      conversao: null as number | null,
      medianaHoras: mediana(tempos),
      amostraTempo: tempos.length,
      ordem: i,
    };
  });
  for (let i = 0; i < funil.length - 1; i++) {
    funil[i].passaram = base.filter(
      (l) =>
        l.historico.some((h) => h.para === funil[i].id) &&
        l.historico.some((h) => h.para === funil[i + 1].id),
    ).length;
    funil[i].conversao = percentual(funil[i].passaram, funil[i].entraram);
  }
  const quebra = funil
    .slice(0, -1)
    .filter((e) => e.entraram >= 3)
    .sort((a, b) => (a.conversao ?? 100) - (b.conversao ?? 100))[0]?.id;
  const sdrs = EQUIPE.filter((e) => e.papel === "sdr" && (f.sdr === "todos" || e.id === f.sdr)).map((p) => {
    const ls = base.filter((l) => l.sdr_id === p.id),
      eventos = ls
        .flatMap((l) => l.eventos)
        .filter((e) => noPeriodo(e.em, de, r.agora)),
      respostas = ls
        .filter((l) => l.primeiro_contato)
        .map((l) => horas(l.created_at, l.primeiro_contato!) * 60),
      avaliadas = ls.filter((l) => l.analise),
      bant = avaliadas.filter((l) =>
        Object.values(fatosEfetivos(l)!.bant).every(
          (b) => b.validado_na_conversa && b.status === "colhido",
        ),
      ),
      calls = ls.flatMap((l) => l.calls),
      fora = ls.filter((l) => l.bant_fora),
      follow = ls
        .flatMap((l) => followups(l, r, true, cadencias === undefined ? undefined : cadenciaDoLead(l, cadencias)))
        .filter((x) => x.devido && noPeriodo(x.em, de, r.agora));
    return {
      ...p,
      leads: ls.length,
      mensagens: eventos.filter(
        (e) => e.direcao === "saida" && ["mensagem", "audio"].includes(e.tipo),
      ).length,
      ativas: ls.filter(
        (l) =>
          ![
            "vendido",
            "perdido",
            "desqualificado",
            "agora_nao",
            "banco",
            "nao_contatar",
          ].includes(l.etapa) && l.primeira_resposta,
      ).length,
      ligacoes: eventos.filter((e) => e.tipo === "ligacao").length,
      atendidas: eventos.filter((e) => e.tipo === "ligacao" && e.atendida)
        .length,
      respostaMediana: mediana(respostas),
      respostaRapida: percentual(
        respostas.filter((x) => x <= 5).length,
        respostas.length,
      ),
      respondidos: respostas.length,
      followFeito: follow.filter((x) => x.feito).length,
      followDevido: follow.length,
      parados: ls.filter((l) => parado(l, r)).length,
      bantPct: percentual(bant.length, avaliadas.length),
      bantN: bant.length,
      avaliadas: avaliadas.length,
      decisorPct: percentual(
        calls.filter((c) => c.decisor_confirmado).length,
        calls.length,
      ),
      calls: calls.length,
      requalPct: percentual(
        fora.filter((l) => l.requalificado).length,
        fora.length,
      ),
      fora: fora.length,
      proximoPct: percentual(
        avaliadas.filter((l) => {
          const p = fatosEfetivos(l)!.proximo_passo;
          return p.acao && p.data;
        }).length,
        avaliadas.length,
      ),
    };
  });
  const perdas = base
    .filter((l) => l.etapa === "perdido")
    .map((l) => ({
      lead: l.id,
      nome: l.nome,
      motivo: l.motivo_perda || "Não colhido",
      etapa:
        [...l.historico].reverse().find((h) => h.para === "perdido")?.de ||
        "novo",
      sdr: l.sdr_id,
      origem: l.origem,
    }));
  const calls = base.flatMap((l) => l.calls),
    marcadas = calls.length,
    realizadas = calls.filter((c) => c.status === "realizada").length,
    noshows = calls.filter((c) => c.status === "no_show").length;
  const indicados = base.filter(
    (l) => l.origem === "Indicação" || !!fatosEfetivos(l)?.quem_indicou.nome,
  );
  const historicoBase = leads.filter(
    (l) =>
      correspondeAoRecorte(l, f),
  );
  const mesInicio = r.agora.slice(0, 7) + "-01T00:00:00-03:00";
  const mesCalls = historicoBase
    .flatMap((l) => l.calls)
    .filter((c) => noPeriodo(c.inicio, mesInicio, r.agora));
  const mesIndicados = historicoBase.filter(
    (l) =>
      noPeriodo(l.created_at, mesInicio, r.agora) &&
      (l.origem === "Indicação" || !!fatosEfetivos(l)?.quem_indicou.nome),
  );
  return {
    base,
    funil,
    quebra,
    sdrs,
    perdas,
    marcadas,
    realizadas,
    noshows,
    recebido: base.reduce((n, l) => n + l.recebido, 0),
    vendas: base.filter((l) => l.pagamentos.length).length,
    indicados: indicados.length,
    mes: {
      indicados: mesIndicados.length,
      callsIndicados: mesIndicados.filter((l) => l.calls.length).length,
      vendasIndicados: mesIndicados.filter((l) => l.pagamentos.length).length,
      marcadas: mesCalls.length,
      realizadas: mesCalls.filter((c) => c.status === "realizada").length,
      noShow: mesCalls.filter((c) => c.status === "no_show").length,
      reagendadas: mesCalls.filter((c) => c.call_pai).length,
    },
    noshowPct: percentual(noshows, realizadas + noshows),
    leadQualPct: percentual(funil[3].entraram, base.length),
    callVendaPct: percentual(
      base.filter(
        (l) =>
          l.pagamentos.length && l.calls.some((c) => c.status === "realizada"),
      ).length,
      base.filter((l) => l.calls.some((c) => c.status === "realizada")).length,
    ),
    perdaMotivoPct: percentual(
      perdas.filter((p) => p.motivo !== "Não colhido").length,
      perdas.length,
    ),
  };
}
