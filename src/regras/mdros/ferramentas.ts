/** Ferramentas locais de leitura. O escopo é aplicado aqui, antes de qualquer regra. Autor: Pedro. */
import { EQUIPE, nomeEtapa } from "../../config";
import type { Lead } from "../../modelo";
import { agenda, diaHora } from "../agenda";
import { cadenciaDoLead } from "../cadencias";
import { passaFiltro, espera, proximaCall } from "../inbox";
import { LINK_FORMULARIO } from "../instagram";
import { filtrosIniciais, followups, inicioPeriodo, noPeriodo, painel, parado, pendenciasGestor, percentual, semaforo } from "../metricas";
import { fatosEfetivos, horas, ms } from "../motor";
import { bibliotecaDeObjecoes, OBJECOES_CALL } from "../objecoes-calls";
import { porOrigem } from "../origem";
import { filaDoDia, horarioDeResposta, mesmoDia, metasDoDia } from "../prospeccao";
import { quentesDoInsta } from "../quentes-insta";
import { segmentos, NOME_SEGMENTO } from "../reativacao";
import { alertasSemResposta, tempoEspera } from "../resposta5min";
import { AMOSTRA_MINIMA, desempenho } from "../uso";
import { resumirAprendizados } from "./aprendizado";
import { historicoTrocas, trocasDevidas, capacidades, nomeSdr } from "../trocas";
import { plantao, resumoPlantao } from "../plantao";
import { closerDe, horariosLivres, textoHorario } from "../agenda-crm";
import { NOME_ESTADO_SINAL, resumoSinais, sinais } from "../sinal";
import { CATEGORIAS_INDICACAO, indicacaoPorSdr, nomeCategoria, rankingPorCategoria, resumoCategorias } from "../indicacao";
import { RESULTADOS_LIGACAO, ligacoesPorSdr } from "../ligacoes";
import { ABORDAGENS, METAS_SOCIAL, SOCIAL_SELLER, resumoSocialSeller } from "../social-seller";
import { NOME_TIPO_PROVA, metricasProvas, provaSugerida } from "../provas";
import { incoerencias } from "../qualificacao";
import { CATALOGO } from "./entender";
import type { AcaoOS, ContextoOS, Entendimento, Intencao, ItemOS, ResultadoOS, UsuarioOS } from "./tipos";

const PRIMEIRO = (nome: string) => nome.split(" ")[0];
const porcento = (n: number | null) => n === null ? "sem dado" : `${n.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
const numero = (n: number | null) => n === null ? "não colhido" : n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
const quando = (iso: string) => new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Fortaleza", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const diaInicio = (agora: string) => new Date(ms(agora) - 3 * 3600000).toISOString().slice(0, 10) + "T00:00:00-03:00";
const itemLead = (l: Lead, detalhe: string): ItemOS => ({ nome: l.nome, detalhe, lead_id: l.id });
const ir = (rotulo: string, destino: AcaoOS["destino"], extra: Partial<AcaoOS> = {}): AcaoOS => ({ rotulo, destino, ...extra });
const PERIODO = { hoje: "Hoje, pelo relógio da demonstração", semana: "Desde segunda-feira até o relógio da demonstração", "30dias": "Últimos 30 dias" };
const AGREGADOS_GESTOR: Intencao[] = ["funil", "sdr", "origem", "no_show", "perdas", "base_parada", "pendencias", "scripts", "aprendizados", "indicacoes", "social_seller", "capacidade"];

/**
 * Entradas: interpretação tipada, usuário e fotografia atual do estado.
 * Saída: apenas números e detalhes necessários à resposta; nunca Lead, telefone,
 * e-mail, transcrição completa ou informação individual de outra SDR.
 */
export function executarFerramenta(e: Entendimento, quem: UsuarioOS, ctx: ContextoOS): ResultadoOS {
  const { regua: r } = ctx;
  const agora = r.agora;
  const entidades = e.entidades;
  const titulo = (id: Intencao) => CATALOGO.find((c) => c.id === id)?.titulo || id;
  const exemplo = (id: Intencao) => CATALOGO.find((c) => c.id === id)?.exemplos[0] || titulo(id);
  const sugestoes = (ids: Intencao[]) => ids.filter((id) => CATALOGO.find((c) => c.id === id)?.quem.includes(quem.papel)).map(exemplo).slice(0, 3);
  const baseResposta: ResultadoOS = {
    status: "respondida", resumo: "", itens: [], regra: "", filtro: quem.papel === "sdr" ? `Só leads de ${PRIMEIRO(quem.nome)}` : "Equipe inteira",
    periodo: "Estado atual, pelo relógio da demonstração", acoes: [], perguntas: sugestoes(quem.papel === "gestor" ? ["funil", "novos_sem_resposta", "origem"] : ["minha_fila", "followups", "como_responder"]), ferramenta: e.intencao, intencao: e.intencao,
  };
  const resposta = (resto: Partial<ResultadoOS>): ResultadoOS => ({ ...baseResposta, ...resto });
  const restrita = () => resposta({ status: "restrita", resumo: "Essa visão fica com o gestor. Quer ver os seus números?", regra: "Permissão aplicada dentro da ferramenta", itens: [], acoes: [{ rotulo: "Ver meus números", pergunta: "Quanto falta pra minha meta hoje?" }], perguntas: [] });
  if (e.alternativas.length > 1) return resposta({ status: "esclarecer", resumo: "Qual dessas duas informações você quer ver?", ferramenta: null, regra: "Duas intenções com a mesma confiança", acoes: e.alternativas.slice(0, 2).map((id) => ({ rotulo: titulo(id), pergunta: exemplo(id) })), perguntas: [] });
  if (!e.intencao || e.confianca < 0.7) return resposta({ status: "lacuna", resumo: "Ainda não sei responder isso com os dados do CRM.", ferramenta: null, regra: "Pergunta fora do catálogo ou confiança abaixo de 70%", perguntas: sugestoes(quem.papel === "gestor" ? ["funil", "agenda", "objecoes_calls"] : ["minha_fila", "agenda", "como_responder"]) });
  const intencao = e.intencao;
  const catalogo = CATALOGO.find((c) => c.id === intencao);
  baseResposta.ferramenta = catalogo?.ferramenta || intencao;
  if (quem.papel === "gestor" && ["metas", "followups"].includes(intencao)) return resposta({ status: "restrita", resumo: "Essa visão é individual da SDR. Selecione Lia ou Nina em Ver como.", regra: "Visão individual da SDR", acoes: [], perguntas: [] });
  if ((catalogo && !catalogo.quem.includes(quem.papel)) || (quem.papel === "sdr" && AGREGADOS_GESTOR.includes(intencao))) return restrita();
  // Um lead alheio só revela a SDR responsável, nunca a ficha nem os eventos.
  const leadPedido = entidades.lead_id ? ctx.leads.find((l) => l.id === entidades.lead_id) : null;
  if (leadPedido && quem.papel === "sdr" && leadPedido.sdr_id !== quem.id) {
    const dona = EQUIPE.find((p) => p.id === leadPedido.sdr_id);
    return resposta({ status: "restrita", resumo: dona ? `Esse lead é da ${PRIMEIRO(dona.nome)}.` : "Esse lead pertence a outra SDR.", regra: "Lead fora do escopo da SDR", acoes: [], perguntas: [] });
  }
  if (quem.papel === "sdr" && entidades.sdr_id && entidades.sdr_id !== quem.id) return restrita();
  const sdr = quem.papel === "sdr" ? quem.id : entidades.sdr_id;
  const porEscopo = ctx.leads.filter((l) => (!sdr || l.sdr_id === sdr) && ms(l.created_at) <= ms(agora));
  // Nessas perguntas a etapa é parte da intenção, não um filtro da etapa atual.
  // Um BANT pode qualificar antes do contato; uma call no-show pode ser reagendada.
  const etapaFiltro = ["novos_sem_resposta", "no_show"].includes(intencao) ? undefined : entidades.etapa;
  const base = porEscopo.filter((l) => (!entidades.origem || l.origem === entidades.origem) && (!etapaFiltro || l.etapa === etapaFiltro) && (!entidades.lead_id || l.id === entidades.lead_id));
  baseResposta.filtro = [sdr ? `Leads de ${EQUIPE.find((p) => p.id === sdr)?.nome || sdr}` : "Equipe inteira", entidades.origem && `Origem: ${entidades.origem}`, etapaFiltro && `Etapa atual: ${nomeEtapa(etapaFiltro)}`, entidades.lead_id && `Lead: ${entidades.lead_id}`].filter(Boolean).join(" · ");
  const periodo = entidades.periodo || "30dias";
  const inicio = periodo === "hoje" ? diaInicio(agora) : inicioPeriodo(agora, periodo);
  const coorte = base.filter((l) => noPeriodo(l.created_at, inicio, agora));
  const estoque = base;
  const periodoOperacional = "Posição atual; não limita pela data de criação do lead";
  const contato = estoque.filter((l) => !l.nao_contatar);
  const acoesConversa = (itens: ItemOS[], destino: AcaoOS["destino"] = "conversas"): AcaoOS[] => {
    const primeiro = itens.find((i) => i.lead_id);
    return [primeiro ? ir("Abrir conversa", "conversas", { lead_id: primeiro.lead_id }) : ir(destino === "conversas" ? "Conversas" : "Prospecção", destino)];
  };
  const dadoPainel = () => painel(periodo === "hoje" ? coorte : base, { ...filtrosIniciais, sdr: sdr || "todos", origem: entidades.origem || "todas", periodo: periodo === "semana" ? "semana" : "30dias" }, r, ctx.cadencias);
  const filtroCoorte = `${baseResposta.filtro} · Leads criados no período`;

  switch (intencao) {
    case "funil": {
      const p = dadoPainel();
      const quebra = p.funil.find((x) => x.id === p.quebra);
      return resposta({ resumo: `${p.base.length} leads entraram no funil no período. ${quebra ? `A maior quebra é depois de ${quebra.nome}: ${quebra.passaram} de ${quebra.entraram} passaram à próxima etapa.` : "Não há amostra suficiente para apontar a maior quebra."}`, total: p.base.length, itens: p.funil.map((x) => ({ nome: x.nome, detalhe: `${x.entraram} entraram · ${x.passaram} passaram · conversão ${porcento(x.conversao)} · mediana ${numero(x.medianaHoras)} h` })), regra: "painel().funil e painel().quebra; passagem registrada no histórico, quebra só com pelo menos 3 entradas", filtro: filtroCoorte, periodo: PERIODO[periodo], acoes: [ir("Painel", "painel")], perguntas: sugestoes(["perdas", "origem", "sdr"]) });
    }
    case "novos_sem_resposta": {
      const rows = alertasSemResposta(contato, agora);
      return resposta({ resumo: `${rows.length} leads novos esperam há mais de 5 minutos.`, total: rows.length, itens: rows.map((x) => itemLead(x.lead, `${tempoEspera(x.minutos)} sem primeiro contato · ${x.sdr}`)), regra: "alertasSemResposta(): sem primeiro contato e sem mensagem, áudio ou ligação da SDR; espera maior que 5 minutos", periodo: periodoOperacional, acoes: [ir("Prospecção", "prospeccao", { ancora: "alertas-5min" })] });
    }
    case "esperando_resposta": {
      const rows = contato.filter((l) => passaFiltro(l, "responder", agora));
      const itens = rows.map((l) => itemLead(l, `${tempoEspera(espera(l, agora)!)} esperando resposta · ${nomeEtapa(l.etapa)}`));
      return resposta({ resumo: `${rows.length} leads estão esperando resposta.`, total: rows.length, itens, regra: "passaFiltro(lead, 'responder'): mensagem do lead posterior à última ação da SDR", periodo: periodoOperacional, acoes: acoesConversa(itens) });
    }
    case "parados": {
      const rows = estoque.filter((l) => !l.nao_contatar && parado(l, r));
      return resposta({ resumo: `${rows.length} leads estão parados há mais de ${r.paradoHoras} horas.`, total: rows.length, itens: rows.map((l) => itemLead(l, `${Math.floor(horas(l.ultimo_contato || l.created_at, agora))} h sem contato · ${nomeEtapa(l.etapa)}`)), regra: "parado(): tempo desde último contato ou criação; etapas encerradas ficam fora", periodo: periodoOperacional, acoes: [ir("Funil de leads", "kanban")] });
    }
    case "sdr": {
      const rows = dadoPainel().sdrs.filter((p) => !sdr || p.id === sdr);
      return resposta({ resumo: `${rows.length} SDRs têm seus números no período. Sem ranking.`, total: rows.length, itens: rows.map((p) => ({ nome: p.nome, detalhe: `Ponto forte: ${p.mensagens} mensagens registradas e ${p.bantN} BANTs validados de ${p.avaliadas} análises. Oportunidade: acompanhar ${p.parados} leads parados e ${p.followDevido - p.followFeito} follow-ups devidos ainda não feitos. 1ª resposta: mediana ${numero(p.respostaMediana)} min; ${porcento(p.respostaRapida)} em até 5 min (${semaforo("resposta", p.respostaRapida, r)}).` })), regra: "painel().sdrs + semaforo('resposta'); sem classificação entre SDRs", filtro: filtroCoorte, periodo: PERIODO[periodo], acoes: [ir("Painel", "painel")] });
    }
    case "origem": {
      const rows = porOrigem(coorte).sort((a, b) => b.vendas - a.vendas || b.leads - a.leads || a.origem.localeCompare(b.origem));
      const maisVendas = rows[0]?.vendas || 0;
      const melhores = rows.filter((x) => x.vendas === maisVendas).map((x) => x.origem);
      const destaque = maisVendas ? `${melhores.join(" e ")} ${melhores.length > 1 ? "empatam com" : "tem"} ${maisVendas} vendas, a maior quantidade por origem.` : "Nenhuma venda registrada nessa coorte.";
      return resposta({ resumo: `${rows.reduce((n, x) => n + x.leads, 0)} leads vieram de ${rows.length} origens no período. ${destaque}`, total: rows.length, itens: rows.map((x) => ({ nome: x.origem, detalhe: `${x.leads} leads · ${x.calls} com call · ${x.vendas} com venda` })), regra: "porOrigem(): leads por origem, quantos têm call e quantos têm pagamento", filtro: filtroCoorte, periodo: PERIODO[periodo], acoes: [ir("Painel", "painel")], perguntas: sugestoes(["funil", "perdas"]) });
    }
    case "agenda": {
      if (entidades.periodo === "30dias") return resposta({ status: "esclarecer", resumo: "A agenda disponível mostra hoje ou os próximos 7 dias. Qual você quer ver?", regra: "agenda(): períodos dia ou semana", acoes: [{ rotulo: "Hoje", pergunta: "Quais calls hoje?" }, { rotulo: "Próximos 7 dias", pergunta: "Quais calls da semana?" }], perguntas: [] });
      const rows = agenda(base, entidades.periodo === "semana" ? "semana" : "dia", agora);
      const itens = rows.map((x) => itemLead(x.lead, `${diaHora(x.call.inicio)}${x.reagendar ? ` · pede reagendamento; sugestão: ${diaHora(x.reagendar.novoInicio)}` : ""}`));
      return resposta({ resumo: `${rows.length} calls estão agendadas ${entidades.periodo === "semana" ? "nos próximos 7 dias" : "hoje"}.`, total: rows.length, itens, regra: "agenda() e sugerirReagendar(): calls agendadas; a sugestão não altera a agenda", periodo: entidades.periodo === "semana" ? "Hoje e os próximos 6 dias" : PERIODO.hoje, acoes: [ir("Prospecção", "prospeccao", { ancora: "agenda-calls" })] });
    }
    case "no_show": {
      const callsPeriodo = base.flatMap((l) => l.calls.filter((c) => noPeriodo(c.inicio, inicio, agora)).map((c) => ({ l, c })));
      const rows = callsPeriodo.filter(({c}) => c.status === "no_show");
      const desfechos = callsPeriodo.filter(({c}) => ["realizada", "no_show"].includes(c.status)).length;
      return resposta({ resumo: `${rows.length} calls terminaram em no-show no período. Taxa: ${porcento(percentual(rows.length, desfechos))} entre ${desfechos} calls realizadas ou com no-show.`, total: rows.length, itens: rows.map(({ l, c }) => itemLead(l, diaHora(c.inicio))), regra: "Calls com status no_show; data de início da call dentro do período. Taxa = no-show ÷ (realizadas + no-show), via percentual()", periodo: PERIODO[periodo], acoes: [ir("Painel", "painel")] });
    }
    case "perdas": {
      const rows = dadoPainel().perdas;
      const grupos = new Map<string, number>();
      for (const x of rows) { const k = `${x.motivo} · ${nomeEtapa(x.etapa)}`; grupos.set(k, (grupos.get(k) || 0) + 1); }
      return resposta({ resumo: `${rows.length} leads estão perdidos na coorte do período.`, total: rows.length, itens: [...grupos].sort((a, b) => b[1] - a[1]).map(([nome, n]) => ({ nome, detalhe: `${n} leads` })), regra: "painel().perdas: motivo e etapa imediatamente anterior à perda", filtro: filtroCoorte, periodo: PERIODO[periodo], acoes: [ir("Painel", "painel")] });
    }
    case "objecoes_calls": {
      const rows = bibliotecaDeObjecoes(ctx.calls).filter((x) => x.calls > 0);
      return resposta({ resumo: `${rows.length} objeções aparecem nas ${ctx.calls.length} calls da biblioteca.`, total: rows.length, itens: rows.map((x) => ({ nome: x.titulo, detalhe: `${x.calls} calls · ${Object.entries(x.resultados).map(([k, n]) => `${k}: ${n}`).join(" · ")}` })), regra: "bibliotecaDeObjecoes(): uma ocorrência por objeção em cada transcrição, incluindo importações da sessão", filtro: "Biblioteca compartilhada; sem identificação de leads ou SDRs", periodo: "Calls disponíveis na sessão, sem filtro por data", acoes: [ir("Biblioteca de objeções", "scripts", { aba: "objecoes" })] });
    }
    case "como_responder": {
      const o = OBJECOES_CALL.find((x) => x.id === entidades.objecao_id);
      if (!o) return resposta({ status: "esclarecer", resumo: "Qual objeção o lead trouxe?", regra: "OBJECOES_CALL: precisa identificar a objeção antes de sugerir", acoes: [{ rotulo: "Decidir com outra pessoa", pergunta: "Como respondo preciso falar com meu marido?" }, { rotulo: "Preço", pergunta: "Como respondo tá caro?" }], perguntas: [] });
      return resposta({ resumo: o.resposta, itens: [{ nome: "Antes da call", detalhe: o.prevencao }], regra: `OBJECOES_CALL, objeção ${o.id}; orientação da biblioteca, sem enviar mensagem`, filtro: "Objeção identificada, sem consulta a dado pessoal", acoes: [ir("Biblioteca de objeções", "scripts", { aba: "objecoes" })], perguntas: sugestoes(["valores", "objecoes_calls"]) });
    }
    case "quentes_insta": {
      const rows = quentesDoInsta(contato, undefined, agora);
      return resposta({ resumo: `${rows.length} leads têm sinais recentes de interesse no Instagram.`, total: rows.length, itens: rows.map((x) => itemLead(x.lead, `${x.pontos} pontos · ${x.sinais.map((s) => s.motivo).join(" · ")}`)), regra: "quentesDoInsta(): sinais ligados pelo @ nos últimos 7 dias; sem não contatar e etapas encerradas", periodo: "Sinais dos últimos 7 dias", acoes: [ir("Prospecção", "prospeccao", { ancora: "quentes-insta" })] });
    }
    case "base_parada": {
      const ss = segmentos(contato, agora);
      const rows = Object.entries(ss).map(([id, ls]) => ({ nome: NOME_SEGMENTO[id as keyof typeof NOME_SEGMENTO], n: ls.filter((l) => l.opt_in).length }));
      const n = rows.reduce((a, b) => a + b.n, 0);
      return resposta({ resumo: `${n} leads da base parada têm opt-in para uma retomada.`, total: n, itens: rows.map((x) => ({ nome: x.nome, detalhe: `${x.n} leads com opt-in` })), regra: "segmentos() + opt_in; não contatar fica fora. O envio ainda depende de template aprovado, silêncio e limite diário", periodo: periodoOperacional, acoes: [ir("Base parada", "prospeccao", { ancora: "base-parada" })] });
    }
    case "pendencias": {
      const rows = pendenciasGestor(estoque, r);
      return resposta({ resumo: `${rows.length} pendências precisam da atenção do gestor.`, total: rows.length, itens: rows.map((x) => itemLead(x.lead, x.texto)), regra: "pendenciasGestor(): call sem marcação após corte ou sugestão pendente há 24 horas", acoes: [ir("Funil de leads", "kanban")] });
    }
    case "scripts": {
      const rows = desempenho(coorte, ctx.scripts, agora).filter((x) => x.versao === null);
      const comparaveis = rows.filter((x) => x.m.resposta24 !== null);
      const melhor = [...comparaveis].sort((a, b) => b.m.resposta24! - a.m.resposta24!)[0];
      return resposta({ resumo: melhor ? `${melhor.script.titulo} tem ${porcento(melhor.m.resposta24)} de resposta em 24 h, a maior taxa observada entre os scripts com amostra suficiente.` : `${rows.length} scripts têm uso registrado. Não há amostra suficiente para dizer qual funciona melhor.`, total: rows.length, itens: rows.map((x) => ({ nome: x.script.titulo, detalhe: `${x.m.usos} usos · resposta em 24 h: ${porcento(x.m.resposta24)} · agendamento em 7 dias: ${porcento(x.m.agendamento7)}${x.m.pequena || x.m.baseResposta < AMOSTRA_MINIMA || x.m.baseAgenda < AMOSTRA_MINIMA ? ` · amostra pequena; mínimo ${AMOSTRA_MINIMA} por indicador` : ""}` })), regra: "desempenho(), linhas consolidadas por script; percentuais usam janelas fechadas e AMOSTRA_MINIMA", filtro: filtroCoorte, periodo: `${PERIODO[periodo]} pela criação do lead; usos registrados na conversa`, acoes: [ir("Scripts", "scripts", { aba: "biblioteca" })] });
    }
    case "minha_fila": {
      if (!sdr) return resposta({ status: "esclarecer", resumo: "De qual SDR você quer ver a fila?", regra: "filaDoDia() exige a SDR para esta pergunta", acoes: EQUIPE.filter((p) => p.papel === "sdr").slice(0, 2).map((p) => ({ rotulo: PRIMEIRO(p.nome), pergunta: `Qual a fila da ${PRIMEIRO(p.nome)}?` })), perguntas: [] });
      const rows = filaDoDia(base, ctx.scripts, agora, r, ctx.cadencias).filter((x) => !x.feito && !x.lead.nao_contatar);
      const itens = rows.map((x) => itemLead(x.lead, `${x.nome} · tentativa ${x.tentativa} de ${x.total}${x.atrasado ? " · atrasado" : ""}`));
      return resposta({ resumo: `${rows.length} leads aguardam uma ação na sua fila.`, total: rows.length, itens, regra: "filaDoDia(): ações pendentes, na mesma ordem da Prospecção; não contatar e feitos ficam fora", periodo: "Fila de hoje, incluindo atrasados", acoes: [ir("Prospecção", "prospeccao"), ...(itens[0] ? [ir("Abrir conversa", "conversas", { lead_id: itens[0].lead_id })] : [])], perguntas: sugestoes(["metas", "followups", "agenda"]) });
    }
    case "metas": {
      if (quem.papel !== "sdr") return resposta({ status: "restrita", resumo: "Essa visão é individual da SDR. Selecione Lia ou Nina em Ver como.", regra: "metasDoDia(): visão individual", acoes: [], perguntas: [] });
      const m = metasDoDia(base, quem.id, agora, r);
      return resposta({ resumo: `Faltam ${m.primeiros.faltam} primeiros contatos e ${m.followups.faltam} follow-ups para sua meta de hoje.`, itens: [{ nome: "Primeiros contatos", detalhe: `${m.primeiros.feito} feitos de ${m.primeiros.meta}` }, { nome: "Follow-ups", detalhe: `${m.followups.feito} feitos de ${m.followups.meta}` }], regra: "metasDoDia(): eventos de hoje e metas configuradas na régua, sem ranking", periodo: PERIODO.hoje, acoes: [ir("Prospecção", "prospeccao")] });
    }
    case "followups": {
      const rows = base.filter((l) => !l.nao_contatar).flatMap((l) => followups(l, r, false, cadenciaDoLead(l, ctx.cadencias)).filter((f) => f.devido && mesmoDia(f.em, agora)).map((f) => ({ l, f })));
      const pendentes = rows.filter((x) => !x.f.feito);
      return resposta({ resumo: `${rows.length} follow-ups vencem hoje; ${pendentes.length} ainda não foram feitos.`, total: rows.length, itens: rows.map(({ l, f }) => itemLead(l, `${f.nome} · ${f.feito ? "feito" : "pendente"} · ${f.canal}`)), regra: "followups() da cadência atual: devido hoje, pelo dia local; atrasados de outros dias aparecem na fila", periodo: PERIODO.hoje, acoes: [ir("Prospecção", "prospeccao")] });
    }
    case "lead":
    case "horario": {
      if (entidades.lead_ids && entidades.lead_ids.length > 1) {
        const candidatos = porEscopo.filter((l) => entidades.lead_ids!.includes(l.id));
        return resposta({ status: "esclarecer", resumo: "Encontrei mais de um lead. Qual deles você quer consultar?", regra: "Nome ambíguo; a seleção usa lead_id", acoes: candidatos.slice(0, 2).map((l) => ({ rotulo: `${l.nome} (${l.id})`, pergunta: intencao === "horario" ? `Que horas ligo para ${l.id}?` : `Como está ${l.id}?` })), perguntas: [] });
      }
      const l = leadPedido && base.find((x) => x.id === leadPedido.id);
      if (!l) return resposta({ status: "esclarecer", resumo: entidades.lead_id ? "Lead não encontrado nesse identificador ou filtro." : "Informe o nome ou o identificador do lead para consultar.", regra: "Lead não identificado no escopo da consulta", acoes: [], perguntas: [] });
      if (intencao === "horario") {
        if (l.nao_contatar) return resposta({ resumo: "Esse lead pediu para não ser contatado. Não há sugestão de ligação.", regra: "nao_contatar bloqueia sugestão de contato", acoes: [], perguntas: [] });
        const h = horarioDeResposta(l);
        return resposta({ resumo: h ? `${l.nome}: ${h.periodo.toLowerCase()}. ${h.ligar}.` : `Ainda não há mensagens suficientes de ${l.nome} para sugerir um horário.`, regra: "horarioDeResposta(): faixa mais frequente, mínimo de 2 mensagens ou áudios do lead; é um indício, não garantia de disponibilidade", acoes: [ir("Abrir conversa", "conversas", { lead_id: l.id })] });
      }
      const f = fatosEfetivos(l);
      const bant = f ? Object.values(f.bant).filter((x) => x.status === "colhido").length : 0;
      const call = proximaCall(l, agora);
      return resposta({ resumo: `${l.nome} está em ${nomeEtapa(l.etapa)} desde ${quando(l.etapa_desde)}.`, total: 1, itens: [{ nome: "Último contato", detalhe: l.ultimo_contato ? quando(l.ultimo_contato) : "Não colhido" }, { nome: "BANT", detalhe: `${bant} de 4 campos colhidos; formulário sozinho não confirma a conversa` }, { nome: "Próxima call", detalhe: call ? diaHora(call.inicio) : "Não há call futura agendada" }, { nome: "Sugestão pendente", detalhe: l.sugestao ? `${nomeEtapa(l.sugestao.etapa)} · ${porcento(l.sugestao.confianca * 100)} de confiança` : "Nenhuma" }, ...(l.nao_contatar ? [{ nome: "Contato", detalhe: "Não contatar: nenhuma retomada sugerida" }] : [])], regra: "Estado do lead, fatosEfetivos() preservando edição SDR e proximaCall()", filtro: `${baseResposta.filtro} · ${l.id}`, acoes: [ir("Abrir conversa", "conversas", { lead_id: l.id })] });
    }
    case "valores":
      return resposta({ resumo: "Os valores a gente apresenta na call, com calma.", regra: "Régua de linguagem de scripts.ts: valores ficam para a call", filtro: "Orientação compartilhada", acoes: [ir("Scripts", "scripts", { aba: "biblioteca" })] });
    case "link_formulario":
      return resposta({ resumo: LINK_FORMULARIO, regra: "LINK_FORMULARIO configurado no módulo Instagram", filtro: "Link da demonstração", acoes: [], perguntas: sugestoes(["valores", "minha_fila"]) });
    case "ajuda": {
      const permitidas = CATALOGO.filter((c) => c.quem.includes(quem.papel));
      return resposta({ resumo: `Você pode consultar ${permitidas.length} temas com seu perfil.`, total: permitidas.length, itens: permitidas.map((c) => ({ nome: c.titulo, detalhe: c.exemplos[0] })), regra: "Catálogo filtrado pelo papel do usuário", filtro: `Perfil ${quem.papel === "sdr" ? "SDR" : "gestor"}`, acoes: [] });
    }
    /* ---------- Reunião de 13/11 ---------- */
    case "trocas": {
      const feitas = historicoTrocas(ctx.leads).filter((t) => !sdr || t.de === sdr || t.para === sdr);
      const devidas = trocasDevidas(ctx.leads, agora, r);
      const doEscopo = (x: { lead: Lead }) => !sdr || x.lead.sdr_id === sdr;
      const pendentes = devidas.trocas.filter(doEscopo).length, acumulo = devidas.acumulo.filter(doEscopo).length, decidir = devidas.decisoes.filter(doEscopo).length;
      return resposta({
        resumo: `${feitas.length} ${feitas.length === 1 ? "lead trocou" : "leads trocaram"} de SDR. ${pendentes} ${pendentes === 1 ? "troca devida" : "trocas devidas"} agora, ${acumulo} no acúmulo de antes da regra e ${decidir} para o gestor decidir.`,
        total: feitas.length,
        itens: feitas.map((t) => itemLead(t.lead, t.banco ? `Foi para o Banco · ${quando(t.em)}` : `${PRIMEIRO(nomeSdr(t.de))} → ${PRIMEIRO(nomeSdr(t.para || ""))} · ${t.texto.replace(/^.*?: /, "").replace(/\.$/, "")} · ${quando(t.em)}`)),
        regra: `trocasDevidas(): ${r.troca?.followupsSemResposta ?? 8} follow-ups sem resposta ou ${r.troca?.diasSemContato ?? 7} dias sem a SDR chamar; uma troca por lead, a segunda vai para o Banco ou para o gestor`,
        periodo: periodoOperacional,
        acoes: [ir("Prospecção", "prospeccao", { ancora: "trocas-sdr" })],
      });
    }
    case "plantao": {
      const hoje = plantao(contato, agora, r);
      const resumo = resumoPlantao(ctx.leads, agora, r);
      const NOME = { aguardando: "esperando alguém assumir", assumido: "assumido, falta chamar", atendido: "atendido no prazo", fila_manha: "fila da manhã" } as const;
      return resposta({
        resumo: `${hoje.length} ${hoje.length === 1 ? "lead chegou" : "leads chegaram"} fora do horário hoje. No total: ${resumo.atendidos} atendidos no prazo, ${resumo.redistribuidos} redistribuídos e ${resumo.abertos} em aberto.`,
        total: hoje.length,
        itens: hoje.map((x) => itemLead(x.lead, `${NOME[x.estado]}${x.responsavel ? ` · ${PRIMEIRO(nomeSdr(x.responsavel))}` : x.oferecidoA.length ? ` · oferecido a ${x.oferecidoA.map((id) => PRIMEIRO(nomeSdr(id))).join(" e ")}` : ""}${x.restanteMin !== null ? ` · faltam ${x.restanteMin} min` : ""}`)),
        regra: `Depois das ${r.expediente?.fim ?? 17}h: assumir em ${r.foraDoHorario?.assumirMin ?? 3} min e chamar em ${r.foraDoHorario?.contatoMin ?? 2}; sem isso, vai para a próxima SDR`,
        periodo: PERIODO.hoje,
        acoes: [ir("Prospecção", "prospeccao", { ancora: "plantao" })],
      });
    }
    case "horarios_livres": {
      const closer = closerDe();
      const livres = horariosLivres(ctx.leads, agora, 6, closer, r);
      return resposta({
        resumo: livres.length ? `${livres.length} próximos horários livres na agenda do ${closer.nome}.` : `A agenda do ${closer.nome} não tem horário livre nos próximos dias.`,
        total: livres.length,
        itens: livres.map((h) => ({ nome: textoHorario(h), detalhe: `Call de ${closer.duracaoMin ?? 60} min` })),
        regra: "horariosLivres(): janelas de atendimento do closer, sem call em cima de outra",
        filtro: "Agenda do CRM",
        periodo: "A partir do relógio da demonstração",
        acoes: [ir("Agenda do closer", "prospeccao", { ancora: "agenda-closer" })],
      });
    }
    case "sinais": {
      const lista = sinais(base, agora);
      const t = resumoSinais(base, agora);
      return resposta({
        resumo: `${t.pagos} ${t.pagos === 1 ? "sinal pago" : "sinais pagos"}: ${t.converteu} converteram em venda${t.conversao !== null ? ` (${t.conversao}%)` : ""}, ${t.emAberto} em aberto e ${t.desistiu} com desistência.`,
        total: lista.length,
        itens: lista.map((x) => itemLead(x.lead, `${NOME_ESTADO_SINAL[x.estado]} · R$ ${x.valor.toLocaleString("pt-BR")} fictício · há ${x.dias} ${x.dias === 1 ? "dia" : "dias"}${x.motivo ? ` · ${x.motivo}` : ""}`)),
        regra: "sinais(): pagamento do tipo sinal; restante ou venda depois dele converte; base antiga até R$ 10 mil conta como sinal",
        periodo: periodoOperacional,
        acoes: [ir("Painel", "painel")],
      });
    }
    case "indicacoes": {
      const cats = resumoCategorias(ctx.leads);
      const itens: ItemOS[] = CATEGORIAS_INDICACAO.map((c) => {
        const x = cats.find((y) => y.categoria === c.id)!;
        const top = rankingPorCategoria(ctx.leads, c.id).find((l) => l.indicados > 0);
        return { nome: c.nome, detalhe: `${x.indicados} indicados · ${x.calls} com call · ${x.vendas} vendas${x.conversao !== null ? ` (${x.conversao}%)` : ""}${top ? ` · quem mais trouxe: ${top.nome}` : ""}` };
      });
      const total = cats.reduce((n, c) => n + c.indicados, 0);
      return resposta({ resumo: `${total} leads vieram por indicação: embaixadores, mentorados e Tools.`, total, itens, regra: "Categoria pelo prefixo do ref (emb_, men_, tools_); cliente da base que indica entra em Mentorados", filtro: "Equipe inteira", periodo: periodoOperacional, acoes: [ir("Painel", "painel")] });
    }
    case "pedidos_indicacao": {
      const sdrs = sdr ? [sdr] : EQUIPE.filter((p) => p.papel === "sdr").map((p) => p.id);
      const rows = indicacaoPorSdr(ctx.leads, sdrs, new Set(ctx.scripts.filter((x) => x.categoria === "indicacao").map((x) => x.id)));
      return resposta({
        resumo: sdr ? `${rows[0].pedidos} pedidos de indicação, ${rows[0].responderam} com resposta e ${rows[0].obtidas} indicações obtidas.` : `${rows.reduce((n, x) => n + x.pedidos, 0)} pedidos de indicação na equipe. Sem ranking.`,
        total: rows.length,
        itens: rows.map((x) => ({ nome: PRIMEIRO(nomeSdr(x.sdr)), detalhe: `${x.clientes} clientes na carteira · ${x.pedidos} pedidos · ${x.responderam} responderam · ${x.obtidas} indicações obtidas · ${x.vendas} viraram venda` })),
        regra: "Pedido: script de indicação enviado ou pedido registrado na conversa. Obtida: lead novo ligado ao cliente que indicou",
        periodo: periodoOperacional,
        acoes: [ir("Painel", "painel")],
      });
    }
    case "ligacoes": {
      const sdrs = sdr ? [sdr] : EQUIPE.filter((p) => p.papel === "sdr").map((p) => p.id);
      const rows = ligacoesPorSdr(ctx.leads, sdrs);
      return resposta({
        resumo: `${rows.reduce((n, x) => n + x.ligacoes, 0)} ligações registradas, ${rows.reduce((n, x) => n + x.atendidas, 0)} atendidas.`,
        total: rows.length,
        itens: rows.map((x) => ({ nome: PRIMEIRO(nomeSdr(x.sdr)), detalhe: `${x.ligacoes} ligações · ${x.atendidas} atendidas (${porcento(x.pctAtendidas)}) · duração média ${x.duracaoMedia === null ? "sem dado" : `${numero(x.duracaoMedia)} min`} · ${RESULTADOS_LIGACAO.filter((y) => x.porResultado[y.id]).map((y) => `${y.nome.toLowerCase()}: ${x.porResultado[y.id]}`).join(" · ") || "sem resultado"}` })),
        regra: "Ligações pelo WhatsApp registradas na conversa ou pelo discador; a antiga, sem resultado, vale pela atendida",
        periodo: "Todas as ligações registradas",
        acoes: [ir("Discador", "ligacoes"), ir("Painel", "painel")],
      });
    }
    case "social_seller": {
      const t = resumoSocialSeller(ctx.abordagens || ABORDAGENS, ctx.leads, ctx.scripts, agora);
      return resposta({
        resumo: `${SOCIAL_SELLER.nome.split(" ")[0]} fez ${t.hoje} abordagens hoje (meta proposta: ${t.metaDia}). Na semana: ${t.semana} abordagens, ${porcento(t.pctRespostas)} de resposta, ${t.leads} leads e ${t.calls} ${t.calls === 1 ? "call" : "calls"}.`,
        total: t.semana,
        itens: [
          { nome: "Dias úteis na meta", detalhe: `${t.diasNaMeta} de ${t.diasUteis}` },
          { nome: "Aqueceu antes do Direct", detalhe: `${porcento(t.pctAquecidas)} dos Directs; resposta ${porcento(t.aquecimento.aquecidas)} contra ${porcento(t.aquecimento.frias)} sem aquecer` },
          { nome: "Direct com script aprovado", detalhe: t.scriptsAprovados ? porcento(t.pctComScript) : "Sem script aprovado: a aderência fica sem medida" },
          ...t.porTipo.map((x) => ({ nome: x.nome, detalhe: `${x.n} abordagens · ${porcento(x.pct)} de resposta` })),
          { nome: "Bônus", detalhe: "A definir" },
        ],
        regra: `Metas em proposta (${METAS_SOCIAL.abordagensDia} por dia, ${METAS_SOCIAL.respostasPct}% de resposta); lead e call vêm do CRM`,
        filtro: "Social Seller fictícia",
        periodo: "Últimos 7 dias",
        acoes: [ir("Social Seller", "social"), ir("Painel", "painel")],
      });
    }
    case "provas": {
      const m = metricasProvas(ctx.leads);
      const alvo = entidades.especialidade ? provaSugerida({ especialidade: entidades.especialidade } as Lead) : null;
      const lista = m.filter((x) => !entidades.especialidade || x.prova.especialidade === entidades.especialidade || x.prova.especialidade === "Todas");
      return resposta({
        resumo: alvo ? `Para ${entidades.especialidade}: ${alvo.titulo} (${NOME_TIPO_PROVA[alvo.tipo].toLowerCase()}, autorizada).` : entidades.especialidade ? `Não há prova autorizada para ${entidades.especialidade}.` : `${m.filter((x) => x.prova.autorizada).length} provas autorizadas na biblioteca.`,
        total: lista.length,
        itens: lista.map((x) => ({ nome: x.prova.titulo, detalhe: `${NOME_TIPO_PROVA[x.prova.tipo]} · ${x.prova.especialidade} · ${x.prova.autorizada ? "autorizada" : "sem autorização: não sai"} · ${x.usos} usos${x.pct !== null ? ` · ${x.pct}% de resposta` : ""}` })),
        regra: "Só prova com autorização registrada é sugerida; a da especialidade vem antes da de todas",
        filtro: entidades.especialidade ? `Especialidade: ${entidades.especialidade}` : "Biblioteca inteira",
        periodo: periodoOperacional,
        acoes: [ir("Provas sociais", "scripts", { aba: "provas" })],
      });
    }
    case "capacidade": {
      const rows = capacidades(ctx.leads, r);
      const folga = [...rows].sort((a, b) => b.folga - a.folga)[0];
      return resposta({
        resumo: `${folga ? `${PRIMEIRO(folga.nome)} tem mais folga: ${folga.folga} leads.` : ""} Capacidade de ${r.capacidade?.padrao ?? 60} leads ativos por SDR.`.trim(),
        total: rows.length,
        itens: rows.map((x) => ({ nome: PRIMEIRO(x.nome), detalhe: `${x.carga} de ${x.capacidade} (${x.pct}%) · folga ${x.folga}` })),
        regra: "capacidades(): leads ativos por SDR contra a capacidade da régua; a troca vai para quem tem mais folga",
        periodo: periodoOperacional,
        acoes: [ir("Prospecção", "prospeccao", { ancora: "trocas-sdr" })],
      });
    }
    case "incoerencias": {
      const rows = contato.map((l) => ({ l, i: incoerencias(l) })).filter((x) => x.i.length);
      return resposta({
        resumo: `${rows.length} ${rows.length === 1 ? "lead tem" : "leads têm"} respostas que não batem.`,
        total: rows.length,
        itens: rows.map((x) => itemLead(x.l, x.i.map((y) => y.texto).join(" "))),
        regra: "incoerencias(): especialidade, prazo do formulário contra a conversa, situação de atendimento e decisor da agenda",
        periodo: periodoOperacional,
        acoes: acoesConversa(rows.map((x) => itemLead(x.l, ""))),
      });
    }
    case "aprendizados": {
      const a=ctx.memoria ? resumirAprendizados(ctx.memoria,quem,agora,undefined,ctx.scripts) : null;
      if (!a) return resposta({status:"lacuna",resumo:"Ainda não há histórico de perguntas disponível nesta consulta.",ferramenta:null,regra:"Aprendizados dependem do histórico de perguntas",acoes:[]});
      const total=a.maisPerguntado.reduce((n,t)=>n+t.total,0);
      return resposta({resumo:`${total} perguntas anteriores a esta consulta foram registradas na janela de aprendizado.`,total,
        itens:a.maisPerguntado.map(t=>({nome:t.titulo,detalhe:`${t.total} perguntas · ${t.porUsuario.map(p=>`${p.nome.split(" ")[0]} ${p.total}`).join(" · ")} · ajudou: ${porcento(t.ajudouPct)}`})),
        regra:"resumirAprendizados(): perguntas por tema, feedback somente quando informado; sem ranking",periodo:"Janela configurada em mdros-config.json",acoes:[ir("Ver aprendizados","aprendizados")]});
    }
  }
}
