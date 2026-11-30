/** Intérprete local e determinístico. Não executa ações nem concede acesso. Autor: Pedro. */
import catalogo from "../../dados/mdros-intencoes.json";
import { EQUIPE, ETAPAS, ORIGENS, SAIDAS } from "../../config";
import type { Lead } from "../../modelo";
import { detectarObjecoes } from "../objecoes-calls";
import type { Entendimento, EntidadesOS, Intencao, IntencaoCatalogo, UsuarioOS } from "./tipos";

export const CATALOGO = catalogo as IntencaoCatalogo[];
export const normalizarPergunta = (texto: string) => texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
const palavra = (texto: string, termo: string) => new RegExp(`(?:^|[^a-z0-9])${termo.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=$|[^a-z0-9])`).test(texto);

function entidades(pergunta: string, leads: Lead[]): EntidadesOS {
  const t = normalizarPergunta(pergunta);
  const out: EntidadesOS = {};
  const equipe = EQUIPE.filter((u) => u.papel === "sdr" && (palavra(t, normalizarPergunta(u.nome)) || palavra(t, normalizarPergunta(u.nome.split(" ")[0]))));
  if (equipe.length === 1) out.sdr_id = equipe[0].id;
  const ids = [...t.matchAll(/\bl[- ]?(\d{1,4})\b/g)].map((m) => `L-${m[1].padStart(4, "0")}`);
  // Preserva id explícito inexistente: a ferramenta responde que não encontrou, sem escolher outro lead.
  const nomeDo = (l: Lead) => normalizarPergunta(l.nome.replace(/^dr[a]?\.?\s*/i, ""));
  const completos = leads.filter((l) => palavra(t, nomeDo(l)));
  const nomeados = (completos.length ? completos : leads.filter((l) => palavra(t, nomeDo(l).split(" ")[0]))).map((l) => l.id);
  const encontrados = [...new Set(ids.length ? ids : nomeados)];
  if (encontrados.length === 1) out.lead_id = encontrados[0];
  if (encontrados.length > 1) out.lead_ids = encontrados;
  if (/\bhoje\b|\bdo dia\b/.test(t)) out.periodo = "hoje";
  else if (/\bsemana\b|(?:ultimos|ultimas|proximos|proximas) (?:7|sete) dias/.test(t)) out.periodo = "semana";
  else if (/(?:30|trinta) dias|\bmes\b|\bmensal\b/.test(t)) out.periodo = "30dias";
  out.origem = [...ORIGENS].sort((a, b) => b.length - a.length).find((o) => palavra(t, normalizarPergunta(o)));
  if (!out.origem && /\btrafego pago\b|\bmeta ads\b/.test(t)) out.origem = "Tráfego";
  const etapa = [...ETAPAS, ...SAIDAS].sort((a, b) => b.nome.length - a.nome.length).find((e) => palavra(t, normalizarPergunta(e.nome)) || ("equivalencia" in e && typeof e.equivalencia === "string" && palavra(t, normalizarPergunta(e.equivalencia))));
  if (etapa) out.etapa = etapa.id;
  const achado = detectarObjecoes(pergunta)[0];
  if (achado) out.objecao_id = achado.objecao;
  else if (/\b(marido|esposa|conjuge|socio|pais|pai|mae)\b/.test(t)) out.objecao_id = 1;
  else if (/\b(caro|preco|valor menor)\b/.test(t)) out.objecao_id = 4;
  else if (/precisa? pensar|vou pensar/.test(t)) out.objecao_id = 7;
  // Reunião de 13/11: especialidade para a prova social.
  const esp: [RegExp, string][] = [
    [/pediatr/, "Pediatria"],
    [/dermato/, "Dermatologia"],
    [/gineco|obstetr/, "Ginecologia e obstetrícia"],
    [/clinic[oa] (?:geral|medic)|\bmfc\b|medicina de familia/, "Clínica médica ou MFC"],
    [/endocrin|nutrolog/, "Endocrinologia ou nutrologia"],
    [/ortoped/, "Ortopedia"],
  ];
  out.especialidade = esp.find(([re]) => re.test(t))?.[1];
  // Campos não encontrados não entram no contrato.
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v !== undefined)) as EntidadesOS;
}

/** Regras semânticas curtas; os exemplos e termos editáveis complementam variantes. */
function candidatos(t: string, e: EntidadesOS): Intencao[] {
  const encontrados = new Set<Intencao>();
  const marcar = (id: Intencao, ok: boolean) => { if (ok) encontrados.add(id); };
  const objecao = /como (?:eu )?respond|o que (?:eu )?(?:falo|digo)|lead (?:disse|falou)|como (?:eu )?(?:trato|lido)/.test(t);
  marcar("como_responder", objecao || /^(?:ta|esta|achei) caro[?.!]*$/.test(t));
  marcar("funil", /\bfunil\b|\bquebra\b|etapa (?:que )?mais perde|conversao (?:entre|por) etapas/.test(t));
  marcar("novos_sem_resposta", /(?:5|cinco) (?:min\b|minutos)/.test(t) && /lead|esper|aguard|respost|contato/.test(t) || /novos?.*(?:primeiro contato|sem (?:resposta|mensagem|contato))/.test(t));
  marcar("esperando_resposta", !encontrados.has("novos_sem_resposta") && !objecao && /(?:quem|conversas|mensage[mn]|lead).*(?:esperando resposta|aguarda.*resposta|preciso responder|sem resposta)|quem (?:eu )?(?:preciso|devo) responder|conversas (?:preciso|pra|para) responder/.test(t));
  marcar("base_parada", /reabrir|reativacao|base parada|opt.in.*(?:voltar|retomar)/.test(t));
  marcar("parados", !encontrados.has("base_parada") && /\bparad[oa]s?\b|48 (?:h\b|horas)|mais de (?:2|dois) dias/.test(t));
  marcar("scripts", /script.*(?:melhor|funciona|desempenho|resultad|amostra)|(?:desempenho|resultad|amostra).*scripts?|roteiro.*mais resposta/.test(t));
  marcar("sdr", !encontrados.has("scripts") && !/mais pergunt|temas/.test(t) && ((/\bsdrs?\b/.test(t) && /desempenho|tempo|resposta|numeros|qualidade|indo/.test(t)) || !!e.sdr_id && /como.*(?:indo|numeros|desempenho)|tempo de resposta/.test(t)));
  marcar("origem", /origem|origens|\bcanal\b|\bcanais\b|de onde (?:vieram|vem|chegam)/.test(t));
  marcar("no_show", /no[- ]?shows?|faltou.*call|calls?.*(?:falta|faltaram)|taxa de ausencia/.test(t));
  marcar("pendencias", /pendencias?|pendente|sugestao.*sem resposta|call.*sem marcacao/.test(t));
  marcar("horario", /que horas.*(?:ligo|ligar|chamo)|quando.*ligar|(?:melhor )?horario.*(?:ligar|responde|resposta)|horas.*(?:responde)/.test(t));
  // Reunião de 13/11: a agenda do CRM tem os horários livres do closer.
  marcar("horarios_livres", /horarios? livres?|horario disponivel|disponibilidade.*closer|agenda do closer|closers?.*(?:livre|disponivel)|vaga na agenda/.test(t));
  marcar("agenda", !encontrados.has("no_show") && !encontrados.has("pendencias") && !encontrados.has("horario") && !encontrados.has("horarios_livres") && /\bagenda\b|calls?.*(?:hoje|semana|marcadas?|reagendar)|reagendar.*call/.test(t));
  marcar("perdas", !/etapa.*mais perde/.test(t) && /\bperdas?\b|\bperdendo\b|\bperdemos\b/.test(t));
  marcar("objecoes_calls", !objecao && /objecoes?|transcricoes/.test(t) && /calls?|biblioteca|frequentes|aparece|resumo/.test(t));
  marcar("quentes_insta", /insta(?:gram)?/.test(t) && /quente|interagiu|interacao|sinais/.test(t));
  marcar("minha_fila", /\bfila\b|quem (?:eu )?chamo|quem.*(?:devo chamar|chamar primeiro|precisa chamar)/.test(t));
  marcar("metas", /\bmetas?\b/.test(t) && !/meta ads|social seller|abordag/.test(t));
  marcar("followups", /follow[- ]?ups?|cadencia/.test(t));
  marcar("lead", !encontrados.has("horario") && /\bficha\b|\bstatus\b|(?:qual|em que).*etapa|proximo passo|como (?:esta|ficou)/.test(t) && (!!e.lead_id || !!e.lead_ids?.length || /\bficha\b|\bstatus\b/.test(t)));
  marcar("valores", !objecao && /(?:posso|quando|onde|regra).*(?:preco|valor(?:es)?|investimento)/.test(t));
  marcar("link_formulario", /(?:link|endereco|onde.*acho).*(?:formulario|bant)/.test(t));
  marcar("ajuda", /sabe responder|como uso.*mdr|perguntas posso|suas funcoes|ajuda.*chat|^ajuda[?.!]*$/.test(t));
  marcar("aprendizados", /aprendizados|mais pergunt|temas.*pergunt|perguntas.*sem resposta|aprendemos.*perguntas/.test(t));
  // Reunião de 13/11.
  marcar("trocas", /troc(?:a|as|ou|aram|ar) de sdr|mudou de sdr|redistribu|(?:lead|leads).*outra sdr/.test(t));
  marcar("plantao", /plantao|fora do horario|depois das 17|depois do expediente/.test(t));
  marcar("sinais", !/insta/.test(t) && /\bsina(?:l|is)\b|pagaram o restante|pagou o restante/.test(t));
  const pedido = /pedid\w* de indicac|pedi(?:u|ram|r) indicac|indicacoes obtidas/.test(t);
  marcar("pedidos_indicacao", pedido);
  marcar("indicacoes", !pedido && /indicac|indicad|indicou|indicaram|embaixador|mentorad|\btools\b/.test(t));
  marcar("ligacoes", !encontrados.has("horario") && /ligacoes|\bligacao\b|caixa postal|discador|chamadas? (?:de |no |pelo )?whatsapp/.test(t));
  marcar("social_seller", /social seller|abordage(?:m|ns)/.test(t));
  marcar("provas", /provas? socia|\bprovas?\b|depoimento/.test(t));
  marcar("capacidade", /capacidade|\bcarga\b|\bfolga\b|sobrecarregad/.test(t));
  marcar("incoerencias", /nao batem|inconsisten|incoeren|contradi/.test(t));
  // "Por origem" dentro de uma pergunta operacional é filtro, não outra pergunta.
  if (encontrados.has("origem") && encontrados.size > 1 && !/de onde|qual canal|quantos leads por canal|mostra (?:as )?origens|vendas por origem/.test(t)) encontrados.delete("origem");
  return [...encontrados];
}

/**
 * Reconhece a pergunta; acesso é aplicado dentro da ferramenta, nunca pelo texto.
 * Empate em duas intenções independentes pede esclarecimento. Não adivinha lacunas.
 */
export function entender(pergunta: string, _quem: UsuarioOS, leads: Lead[] = []): Entendimento {
  const t = normalizarPergunta(pergunta);
  const e = entidades(pergunta, leads);
  // Os horários livres vêm da agenda do CRM (reunião de 13/11); o pós-venda segue sem fonte.
  if (/acompanhamento.*(?:fecha|venda|mentoria)|(?:depois|apos) (?:que )?fech/.test(t))
    return { intencao: null, entidades: e, confianca: 0, alternativas: [] };
  const semanticos = candidatos(t, e);
  const exatos = CATALOGO.filter((c) => c.exemplos.some((x) => normalizarPergunta(x).replace(/[?!.,]/g, "") === t.replace(/[?!.,]/g, ""))).map((c) => c.id);
  // Uma frase de exemplo pode mencionar outra entidade; prevalece a intenção explícita dela.
  // Termos novos no catálogo podem acrescentar uma expressão sem alterar o motor.
  // Uma palavra solta só vale sozinha; frases exigem correspondência inteira.
  const termos = CATALOGO.filter((c) => c.palavras.some((p) => {
    const n = normalizarPergunta(p);
    return n.includes(" ") ? palavra(t, n) : t.replace(/[?!.,]/g, "") === n;
  })).map((c) => c.id);
  const opcoes = exatos.length ? exatos : semanticos.length ? semanticos : termos;
  if (opcoes.length > 1) return { intencao: null, entidades: e, confianca: 0.72, alternativas: opcoes.slice(0, 2) };
  if (opcoes.length === 1) return { intencao: opcoes[0], entidades: e, confianca: exatos.length ? 1 : 0.88, alternativas: [] };
  return { intencao: null, entidades: e, confianca: 0, alternativas: [] };
}
