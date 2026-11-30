/** Aprendizado local das perguntas. Só o gestor transforma uma sugestão em combinado. Autor: Pedro. */
import dadosConfig from "../../dados/mdros-config.json";
import scriptsJson from "../../dados/scripts.json";
import { EQUIPE, ETAPAS, ORIGENS, SAIDAS } from "../../config";
import { OBJECOES_CALL } from "../objecoes-calls";
import { avisoLinguagem, validar, type Script } from "../scripts";
import { ms } from "../motor";
import { CATALOGO, normalizarPergunta } from "./entender";
import { mascarar } from "./privacidade";
import type { Entendimento, ResultadoOS, UsuarioOS } from "./tipos";
import type { AprendizadosOS, ConfigMemoriaOS, DicaOS, EstadoMemoriaOS, EstrategiaOS, RegistroPerguntaOS, TemaOS } from "./memoria-tipos";

export const CONFIG: ConfigMemoriaOS = dadosConfig;
const DIA = 86400000;
const primeiro = (nome: string) => nome.split(" ")[0];
const slug = (texto: string) => normalizarPergunta(texto).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const usuarioValido = (quem: UsuarioOS) => EQUIPE.some((p) => p.id === quem.id && p.papel === quem.papel);
const gestor = (quem: UsuarioOS) => usuarioValido(quem) && quem.papel === "gestor";
const exigirGestor = (quem: UsuarioOS) => { if (!gestor(quem)) throw new Error("Só o gestor pode aprovar ou descartar uma estratégia."); };
const equipeNome = (id: string) => EQUIPE.find((p) => p.id === id)?.nome || "Usuário não encontrado";
const textoNormalizado = (texto: string) => normalizarPergunta(mascarar(texto)).replace(/[?!.,:;"']/g, "").replace(/\s+/g, " ").trim();

/** O tema usa IDs quando há intenção conhecida; nomes de leads não geram novos temas. */
export function temaDaPergunta(texto: string, e: Entendimento): string {
  const t = textoNormalizado(texto);
  if (e.intencao === "como_responder" && e.entidades.objecao_id) return `objecao:${e.entidades.objecao_id}`;
  // Reunião de 13/11: a agenda do CRM responde horários livres; a lacuna virou funcionalidade.
  if (e.intencao === "horarios_livres") return "horarios_livres";
  if (/horarios? livres?|disponibilidade.*closer|agenda.*(?:livre|disponivel)/.test(t)) return "lacuna:agenda_disponivel";
  if (/acompanhamento.*(?:fecha|venda|mentoria)|(?:depois|apos) (?:que )?fech/.test(t)) return "lacuna:acompanhamento";
  if (e.intencao === "como_responder") return `script:${t}`;
  if (e.intencao) return e.intencao;
  if (/como (?:eu )?respond|o que (?:eu )?(?:falo|digo)/.test(t)) return `script:${t}`;
  return `lacuna:${t}`;
}

/** Só IDs conhecidos e enums fechados entram nos metadados da memória. */
function entidadesSeguras(e: Entendimento): RegistroPerguntaOS["entidades"] {
  const x = e.entidades, out: RegistroPerguntaOS["entidades"] = {};
  if (EQUIPE.some((p) => p.id === x.sdr_id && p.papel === "sdr")) out.sdr_id = x.sdr_id;
  if (x.lead_id && /^L-\d{4}$/.test(x.lead_id)) out.lead_id = x.lead_id;
  if (x.lead_ids) { const ids = [...new Set(x.lead_ids.filter((id) => /^L-\d{4}$/.test(id)))]; if (ids.length) out.lead_ids = ids; }
  if (x.periodo && ["hoje", "semana", "30dias"].includes(x.periodo)) out.periodo = x.periodo;
  if (x.origem && ORIGENS.includes(x.origem)) out.origem_id = slug(x.origem);
  if ([...ETAPAS, ...SAIDAS].some((et) => et.id === x.etapa)) out.etapa_id = x.etapa;
  if (OBJECOES_CALL.some((o) => o.id === x.objecao_id)) out.objecao_id = x.objecao_id;
  return out;
}

/** Projeta campos permitidos. A resposta completa nunca é copiada para este registro. */
export function criarRegistro(
  id: string, texto: string, quem: UsuarioOS, em: string, e: Entendimento,
  resposta: Pick<ResultadoOS, "status" | "ferramenta">, ajudou: "sim" | "nao" | null = null,
): RegistroPerguntaOS {
  if (!usuarioValido(quem)) throw new Error("Usuário da demonstração não encontrado.");
  if (!id.trim() || !Number.isFinite(ms(em))) throw new Error("Pergunta precisa de identificador e horário válidos.");
  const intencao = CATALOGO.some((c) => c.id === e.intencao) && e.confianca >= 0.7 && e.alternativas.length < 2 ? e.intencao : null;
  const ferramentas = new Set([...CATALOGO.map((c) => c.ferramenta), "resposta_padrao", "respostaPadrao", "respostaPadraoPara"]);
  return {
    id, em, usuario_id: quem.id, papel: quem.papel, texto: mascarar(texto), intencao,
    entidades: entidadesSeguras(e), respondida: resposta.status === "respondida",
    ferramenta: resposta.ferramenta && ferramentas.has(resposta.ferramenta) ? resposta.ferramenta : null,
    ajudou: ajudou === "sim" || ajudou === "nao" ? ajudou : null,
  };
}

export function registrarPergunta(estado: EstadoMemoriaOS, registro: RegistroPerguntaOS): EstadoMemoriaOS {
  if (estado.historico.some((r) => r.id === registro.id)) return estado;
  const quem = EQUIPE.find((p) => p.id === registro.usuario_id && p.papel === registro.papel);
  if (!quem) throw new Error("Usuário da pergunta não encontrado.");
  const origem = ORIGENS.find((o) => slug(o) === registro.entidades.origem_id);
  const limpo = criarRegistro(registro.id, registro.texto, quem, registro.em, {
    intencao: registro.intencao, confianca: registro.intencao ? 1 : 0, alternativas: [],
    entidades: { sdr_id: registro.entidades.sdr_id, lead_id: registro.entidades.lead_id, lead_ids: registro.entidades.lead_ids, periodo: registro.entidades.periodo as "hoje" | "semana" | "30dias", origem, etapa: registro.entidades.etapa_id, objecao_id: registro.entidades.objecao_id },
  }, { status: registro.respondida ? "respondida" : "lacuna", ferramenta: registro.ferramenta }, registro.ajudou);
  return { ...estado, historico: [...estado.historico, limpo] };
}

export function marcarFeedback(estado: EstadoMemoriaOS, id: string, valor: "sim" | "nao" | null, quem: UsuarioOS): EstadoMemoriaOS {
  if (!usuarioValido(quem)) throw new Error("Usuário da demonstração não encontrado.");
  const registro = estado.historico.find((r) => r.id === id);
  if (!registro || registro.usuario_id !== quem.id) throw new Error("Você só pode avaliar a própria pergunta.");
  return { ...estado, historico: estado.historico.map((r) => r.id === id ? { ...r, ajudou: valor } : r) };
}

const entendimentoDoRegistro = (r: RegistroPerguntaOS): Entendimento => ({ intencao: r.intencao, entidades: { objecao_id: r.entidades.objecao_id }, confianca: r.intencao ? 1 : 0, alternativas: [] });
const temaDoRegistro = (r: RegistroPerguntaOS) => temaDaPergunta(r.texto, entendimentoDoRegistro(r));
function tituloTema(tema: string, exemplo: string) {
  if (tema.startsWith("objecao:")) return OBJECOES_CALL.find((o) => String(o.id) === tema.slice(8))?.titulo || "Objeção da conversa";
  if (tema === "lacuna:agenda_disponivel") return "Horários livres do closer";
  if (tema === "lacuna:acompanhamento") return "Acompanhamento depois da venda";
  if (tema.startsWith("script:")) return `O que falar: ${mascarar(exemplo)}`;
  return CATALOGO.find((c) => c.id === tema)?.titulo || mascarar(exemplo);
}
function agrupar(historico: RegistroPerguntaOS[]): TemaOS[] {
  const mapa = new Map<string, RegistroPerguntaOS[]>();
  for (const r of historico) { const tema = temaDoRegistro(r); mapa.set(tema, [...(mapa.get(tema) || []), r]); }
  return [...mapa].map(([tema, rs]) => {
    const avaliadas = rs.filter((r) => r.ajudou !== null), sim = avaliadas.filter((r) => r.ajudou === "sim").length;
    const ids = [...new Set(rs.map((r) => r.usuario_id))];
    return {
      tema, titulo: tituloTema(tema, rs[0].texto), total: rs.length,
      porUsuario: ids.map((id) => ({ id, nome: equipeNome(id), total: rs.filter((r) => r.usuario_id === id).length })),
      ajudouPct: avaliadas.length ? 100 * sim / avaliadas.length : null,
      semResposta: rs.filter((r) => !r.respondida).length, naoAjudou: rs.filter((r) => r.ajudou === "nao").length,
      exemplo: mascarar(rs[0].texto),
    };
  }).sort((a, b) => b.total - a.total || a.titulo.localeCompare(b.titulo));
}

const ATALHOS: Record<string, { dica: string; onde: string; acao: EstrategiaOS["acao"] }> = {
  minha_fila: { dica: "A fila do dia já está na Prospecção, em ordem. Comece pelas ações pendentes e abra a conversa pelo card.", onde: "MDR OS e Prospecção", acao: { rotulo: "Abrir Prospecção", destino: "prospeccao" } },
  horario: { dica: "O horário em que o lead costuma responder já aparece na conversa. Use como indício e confirme a disponibilidade com ele.", onde: "MDR OS e Conversas", acao: { rotulo: "Abrir Conversas", destino: "conversas" } },
  quentes_insta: { dica: "Os sinais do Instagram aparecem em Prospecção, Quentes do Insta. Confira os sinais e abra a conversa antes de decidir a abordagem.", onde: "MDR OS e Prospecção, Quentes do Insta", acao: { rotulo: "Quentes do Insta", destino: "prospeccao", ancora: "quentes-insta" } },
  followups: { dica: "Seus follow-ups estão na Prospecção, junto da tentativa e do script aprovado. A fila inclui os atrasados.", onde: "MDR OS e Prospecção", acao: { rotulo: "Abrir Prospecção", destino: "prospeccao" } },
  metas: { dica: "Suas metas do dia aparecem na Prospecção. Acompanhe primeiros contatos e follow-ups sem comparar com outra SDR.", onde: "MDR OS e Prospecção", acao: { rotulo: "Abrir Prospecção", destino: "prospeccao" } },
  agenda: { dica: "A agenda do dia e da semana está na Prospecção. Confira a call e seus lembretes antes de abrir a conversa.", onde: "MDR OS e Prospecção, Agenda", acao: { rotulo: "Abrir agenda", destino: "prospeccao", ancora: "agenda-calls" } },
  novos_sem_resposta: { dica: "O alerta de novos sem primeiro contato está na Prospecção. Ele mostra quem está esperando há mais de cinco minutos.", onde: "MDR OS e Prospecção", acao: { rotulo: "Abrir alertas", destino: "prospeccao", ancora: "alertas-5min" } },
  esperando_resposta: { dica: "Na tela Conversas, use Responder agora para ver as mensagens que ainda aguardam uma resposta sua.", onde: "MDR OS e Conversas", acao: { rotulo: "Abrir Conversas", destino: "conversas" } },
  parados: { dica: "Os leads parados aparecem no Funil de leads e no filtro Parados da tela Conversas. Confira o último contato antes de retomar.", onde: "MDR OS e Funil de leads", acao: { rotulo: "Abrir Funil", destino: "kanban" } },
  link_formulario: { dica: "O link do formulário está no Instagram e pode ser consultado pelo MDR OS, sem sair da conversa.", onde: "MDR OS", acao: { rotulo: "Consultar link", pergunta: "Qual o link do formulário?" } },
};

function candidatas(temas: TemaOS[], agora: string, config: ConfigMemoriaOS, scripts: Script[]): EstrategiaOS[] {
  const out: EstrategiaOS[] = [];
  const revisao_em = new Date(ms(agora) + config.revisarEmDias * DIA).toISOString();
  for (const t of temas) {
    const nomes = t.porUsuario.map((u) => primeiro(u.nome)).join(" e ");
    const evidencia = `${nomes} ${t.porUsuario.length === 1 ? "perguntou" : "perguntaram"} ${t.total} vezes em ${config.janelaDias} dias sobre ${t.titulo}.`;
    const comum = { tema: t.tema, evidencia, revisao_em, privado: false, metrica: "Medir se as perguntas sobre o tema caíram na próxima janela, sem assumir resultado." };
    const obje = t.tema.startsWith("objecao:") ? OBJECOES_CALL.find((o) => String(o.id) === t.tema.slice(8)) : undefined;
    if (t.total >= config.minimoRepeticoes) {
      if (obje) out.push({ ...comum, id: `R1:${t.tema}`, tipo: "treino", titulo: `Treino: ${obje.titulo}`, dica: `${obje.resposta} Antes da call: ${obje.prevencao}`, muda: "Combinar a orientação e abrir o Playbook para incorporar a pergunta de prevenção. Nada é salvo no Playbook automaticamente.", onde: "Combinado com o gestor no MDR OS; Playbook após edição e salvamento", acao: { rotulo: "Abrir no Playbook", destino: "scripts", aba: "playbook" } });
      else if (ATALHOS[t.tema]) out.push({ ...comum, id: `R1:${t.tema}`, tipo: "atalho", titulo: `Atalho: ${t.titulo}`, dica: ATALHOS[t.tema].dica, muda: "Mostrar o caminho já existente como dica no MDR OS.", onde: ATALHOS[t.tema].onde, acao: ATALHOS[t.tema].acao });
      else if (t.tema === "lacuna:agenda_disponivel") out.push({ ...comum, id: `R1:${t.tema}`, tipo: "melhoria_crm", titulo: "Mostrar horários livres ao agendar", dica: "Incluir os horários livres do closer na tela de agendamento, usando a agenda como fonte. Mostrar a disponibilidade antes de confirmar a call.", muda: "Pedido para copiar: incluir os horários livres do closer na hora de agendar, usando a agenda como fonte. A aprovação registra o pedido, sem implementar a integração.", onde: "Pedido do gestor; nenhum horário é inventado no chat", metrica: "Medir quantas perguntas sobre disponibilidade continuam sem resposta após a integração, quando existir." });
      else if (t.tema.startsWith("script:")) {
        const titulo = `Orientação: ${t.exemplo}`;
        const aprovado = scripts.find((s) => s.status === "aprovado" && (textoNormalizado(s.titulo) === textoNormalizado(titulo) || s.tags.includes(`mdros-tema:${t.tema}`)));
        if (aprovado) out.push({ ...comum, id: `R1:${t.tema}`, tipo: "atalho", titulo: `Script aprovado: ${aprovado.titulo}`, dica: `A orientação já está aprovada na Biblioteca de Scripts: ${aprovado.titulo}. Abra a biblioteca e use a versão em vigor.`, muda: "Apontar para a orientação aprovada que já existe, sem criar uma cópia.", onde: "MDR OS e Biblioteca de Scripts", acao: { rotulo: "Abrir Biblioteca", destino: "scripts", aba: "biblioteca" } });
        else out.push({ ...comum, id: `R1:${t.tema}`, tipo: "script_novo", titulo: "Criar orientação para uma pergunta recorrente", dica: "O gestor vai preparar uma resposta para essa situação no editor de Scripts. Use somente a versão aprovada quando estiver disponível.", muda: "Abrir um rascunho no editor. A aprovação desta estratégia não aprova nem publica o script.", onde: "Editor de Scripts; biblioteca somente depois do fluxo de aprovação", script: { titulo, categoria: "objecao", canal: "mensagem", etapas: ["respondido", "qualificacao"], corpo: "E aí, {{nome}}, beleza? Quero entender melhor o que pesa pra você nessa situação. Pode me contar?", tags: ["orientação a revisar", `mdros-tema:${t.tema}`] } });
      }
      // A agenda livre é lacuna estrutural: resposta manual não comprova disponibilidade.
      if (t.tema.startsWith("lacuna:") && t.tema !== "lacuna:agenda_disponivel" && t.semResposta >= config.minimoRepeticoes) out.push({ ...comum, id: `R2:${t.tema}`, tipo: "resposta_padrao", titulo: `Resposta padrão: ${t.titulo}`, dica: "", evidencia: `${nomes} fizeram ${t.semResposta} perguntas sem resposta em ${config.janelaDias} dias sobre ${t.titulo}.`, muda: "O gestor escreve uma orientação. Depois de aprovada, o MDR OS responde esse tema com o texto e a data de aprovação.", onde: "Resposta do gestor no MDR OS", metrica: "Medir perguntas sem resposta e feedback dessa orientação na próxima janela." });
      for (const u of t.porUsuario) {
        if (u.total < config.minimoRepeticoes || t.porUsuario.some((outro) => outro.id !== u.id && outro.total > 0)) continue;
        const nome = primeiro(u.nome);
        out.push({ ...comum, id: `R3:${t.tema}:${u.id}`, tipo: "coaching", titulo: `Coaching privado: ${nome}`, usuario_id: u.id, privado: true, evidencia: `${nome} perguntou ${u.total} vezes em ${config.janelaDias} dias sobre ${t.titulo}; a outra SDR não perguntou esse tema.`, dica: `Ponto forte: ${nome} buscou orientação ${u.total} vezes sobre o tema. Oportunidade: treinar ${obje?.id === 4 ? "a conversa sobre investimento, mantendo os valores para a call" : t.titulo.toLowerCase()} com o gestor.`, muda: "Oferecer coaching individual ao gestor. Nenhuma comparação aparece para a SDR.", onde: "Aprendizados, apenas para o gestor", acao: { rotulo: "Abrir no Playbook", destino: "scripts", aba: "playbook" } });
      }
    }
    if (t.naoAjudou >= config.minimoNaoAjudou) out.push({ ...comum, id: `R4:${t.tema}`, tipo: "revisar_resposta", titulo: `Revisar resposta: ${t.titulo}`, evidencia: `${t.naoAjudou} avaliações Não ajudou em ${t.total} perguntas sobre ${t.titulo}, em ${config.janelaDias} dias.`, dica: `A orientação sobre ${t.titulo.toLowerCase()} está em revisão pelo gestor. Confira os dados na tela de origem; nenhuma regra muda automaticamente.`, muda: "Revisar a resposta e suas evidências antes de alterar qualquer script ou regra.", onde: "Combinado com o gestor no MDR OS; revisão pelo gestor", metrica: "Medir a proporção de Ajudou nas próximas perguntas avaliadas sobre o tema." });
  }
  return out;
}

/** Toda informação comparativa permanece nesta projeção exclusiva do gestor. */
export function resumirAprendizados(estado: EstadoMemoriaOS, quem: UsuarioOS, agora: string, config: ConfigMemoriaOS = CONFIG, scripts: Script[] = scriptsJson as Script[]): AprendizadosOS | null {
  if (!gestor(quem)) return null;
  const atuais = estado.historico.filter((r) => ms(r.em) <= ms(agora) && ms(r.em) >= ms(agora) - config.janelaDias * DIA);
  const todos = agrupar(atuais);
  const sdrs = agrupar(atuais.filter((r) => r.papel === "sdr"));
  const decididas = new Set(estado.decisoes.map((d) => d.estrategia.id));
  return {
    maisPerguntado: todos,
    semResposta: todos.filter((t) => t.semResposta > 0),
    sugeridas: candidatas(sdrs, agora, config, scripts).filter((e) => !decididas.has(e.id)),
    aprovadas: estado.decisoes.filter((d) => d.status === "aprovada").map((d) => structuredClone(d)),
    descartadas: estado.decisoes.filter((d) => d.status === "descartada").map((d) => structuredClone(d)),
  };
}

export function aprovarEstrategia(estado: EstadoMemoriaOS, estrategia: EstrategiaOS, quem: UsuarioOS, agora: string, resposta?: string): EstadoMemoriaOS {
  exigirGestor(quem);
  if (estrategia.tipo === "resposta_padrao" && !resposta?.trim()) throw new Error("Escreva a resposta padrão antes de aprovar.");
  if (estrategia.tipo === "resposta_padrao" && resposta) {
    const riscos = avisoLinguagem(resposta);
    if (riscos.length) throw new Error(`Revise a resposta antes de aprovar: ${riscos.map((a) => a.rotulo).join("; ")}.`);
    const preco = validar({ corpo: resposta, titulo: "Resposta padrão", categoria: "objecao", canal: "mensagem", tags: [] }).oportunidades.find((a) => a.regra === "preco");
    if (preco) throw new Error("Valores ficam para a call. Retire o preço da resposta padrão antes de aprovar.");
  }
  const snapshot = structuredClone(estrategia);
  snapshot.revisao_em = new Date(ms(agora) + CONFIG.revisarEmDias * DIA).toISOString();
  return { ...estado, decisoes: [...estado.decisoes.filter((d) => d.estrategia.id !== estrategia.id), { estrategia: snapshot, status: "aprovada", em: agora, ...(resposta?.trim() ? { resposta: mascarar(resposta.trim()) } : {}) }] };
}

export function descartarEstrategia(estado: EstadoMemoriaOS, estrategia: EstrategiaOS, quem: UsuarioOS, agora: string, motivo: string): EstadoMemoriaOS {
  exigirGestor(quem);
  if (!motivo.trim()) throw new Error("Informe o motivo do descarte.");
  return { ...estado, decisoes: [...estado.decisoes.filter((d) => d.estrategia.id !== estrategia.id), { estrategia: structuredClone(estrategia), status: "descartada", em: agora, motivo: mascarar(motivo.trim()) }] };
}

/** DTO público sem evidências, contagens por SDR nem coaching, mesmo depois de aprovado. */
export function dicasParaUsuario(estado: EstadoMemoriaOS, quem: UsuarioOS): DicaOS[] {
  if (!usuarioValido(quem)) return [];
  return estado.decisoes
    .filter((d) => d.status === "aprovada" && !d.estrategia.privado && d.estrategia.tipo !== "coaching" && (!d.estrategia.usuario_id || d.estrategia.usuario_id === quem.id))
    .map((d) => ({ id: d.estrategia.id, tema: d.estrategia.tema, texto: mascarar(d.estrategia.tipo === "resposta_padrao" ? d.resposta || "" : d.estrategia.dica), em: d.em }))
    .filter((d) => !!d.texto);
}

/** Só a lacuna aprovada é respondida; uma orientação nunca substitui uma ferramenta de dados. */
export function respostaPadraoPara(estado: EstadoMemoriaOS, texto: string, entendimento: Entendimento, quem: UsuarioOS): DicaOS | null {
  if (entendimento.intencao || entendimento.alternativas.length || !usuarioValido(quem)) return null;
  const tema = temaDaPergunta(texto, entendimento);
  const padroes = new Set(estado.decisoes.filter((d) => d.status === "aprovada" && d.estrategia.tipo === "resposta_padrao").map((d) => d.estrategia.id));
  return dicasParaUsuario(estado, quem).find((d) => padroes.has(d.id) && d.tema === tema) || null;
}
