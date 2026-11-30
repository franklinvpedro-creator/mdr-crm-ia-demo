import type {
  Lead,
  SeedLead,
  Evento,
  Etapa,
  Regua,
  Analise,
  Fatos,
} from "../modelo";
import { ETAPAS, MOTIVOS, FAIXAS, REGUA, EQUIPE } from "../config";
export const ms = (s: string) => new Date(s).getTime();
export const horas = (a: string, b: string) => (ms(b) - ms(a)) / 3600000;
export function iniciarLead(seed: SeedLead): Lead {
  const { eventos: _, ...meta } = seed;
  return {
    ...meta,
    etapa: "novo",
    etapa_desde: seed.created_at,
    ultimo_contato: null,
    primeiro_contato: null,
    primeira_resposta: null,
    eventos: [],
    historico: [],
    calls: [],
    formulario: null,
    bant_fora: false,
    requalificado: false,
    nao_contatar: false,
    analise: null,
    sugestao: null,
    revisao: null,
    edicoes: {},
    motivo_perda: null,
    data_retorno: null,
    recebido: 0,
    pagamentos: [],
  };
}
export function dentroDoCriterio(f: Lead["formulario"], r: Regua = REGUA) {
  return (
    !!f &&
    f.medico &&
    !!f.nome &&
    !!f.whatsapp &&
    !!f.email &&
    !!f.semana &&
    !!f.tem_especialidade &&
    FAIXAS.indexOf(f.faturamento) >= r.qualificacao.faixaMinima &&
    r.qualificacao.prazos.includes(f.prazo)
  );
}
export function precisaAnalisar(l: Lead, agora: string, r: Regua = REGUA) {
  const ultima = l.eventos
    .filter((e) => ["mensagem", "audio", "resumo_ligacao"].includes(e.tipo))
    .at(-1);
  if (!ultima || (l.analise && ms(l.analise.analisado_em) >= ms(ultima.em)))
    return false;
  const corte = new Date(agora).toLocaleTimeString("en-GB", {
    timeZone: "America/Fortaleza",
    hour12: false,
  });
  return (
    horas(ultima.em, agora) >= r.inatividadeIaHoras ||
    Number(corte.slice(0, 2)) >= r.corteHora
  );
}
const rank = (etapa: Etapa) => ETAPAS.findIndex((e) => e.id === etapa);
export function aplicarEvento(
  original: Lead,
  e: Evento,
  r: Regua = REGUA,
): Lead {
  if (e.lead_id !== original.id)
    throw new Error("Evento pertence a outro lead.");
  if (original.eventos.some((x) => x.id === e.id)) return original;
  if (
    !Number.isFinite(ms(e.em)) ||
    ms(e.em) < ms(original.created_at) ||
    ms(e.em) > ms(r.agora)
  )
    throw new Error("Data do evento fora do relógio da demonstração.");
  if (original.eventos.length && ms(e.em) < ms(original.eventos.at(-1)!.em))
    throw new Error("Eventos precisam estar em ordem.");
  if (e.autor.papel === "closer")
    throw new Error("Ações comerciais são registradas pela SDR.");
  const humano = [
    "aceitar_sugestao",
    "rejeitar_sugestao",
    "mover_sdr",
    "marcar_call",
    "edicao_sdr",
    "requalificacao",
  ];
  // Reunião de 13/11: a call pode ser marcada sozinha pela presença na sala (sistema).
  const automatica = e.tipo === "marcar_call" && e.payload?.automatico === true && e.autor.papel === "sistema";
  if (humano.includes(e.tipo) && e.autor.papel !== "sdr" && !automatica)
    throw new Error("Esta ação exige uma SDR.");
  if (
    original.nao_contatar &&
    e.direcao === "saida" &&
    ["mensagem", "audio", "ligacao", "cadencia"].includes(e.tipo)
  )
    throw new Error("Contato bloqueado: o lead pediu para parar.");
  const l = structuredClone(original),
    p = e.payload || {};
  const mover = (
    para: Etapa,
    motivo: string,
    ator: "sistema" | "ia_aceita" | "sdr" = "sistema",
  ) => {
    if (l.etapa === para && l.historico.length) return;
    if (l.nao_contatar && para !== "nao_contatar")
      throw new Error(
        "Não contatar não pode ser revertido nesta demonstração.",
      );
    const retrocesso =
      rank(para) >= 0 &&
      ((rank(l.etapa) >= 0 && rank(para) < rank(l.etapa)) ||
        (rank(l.etapa) < 0 && para !== "vendido"));
    if (retrocesso && ator !== "sdr") return;
    if (retrocesso && !p.motivo?.trim())
      throw new Error("Informe o motivo do retrocesso.");
    l.historico.push({
      id: e.id + "-mov",
      de: l.historico.length ? l.etapa : null,
      para,
      em: e.em,
      quem: ator === "sistema" ? "Sistema" : e.autor.nome,
      ator,
      motivo,
      evento_id: e.id,
    });
    l.etapa = para;
    l.etapa_desde = e.em;
    if (para === "nao_contatar") {
      l.nao_contatar = true;
      l.sugestao = null;
      l.revisao = null;
    }
  };
  const pediuParar =
    e.tipo === "opt_out" || (e.direcao === "entrada" && p.opt_out === true);
  if (pediuParar) {
    mover("nao_contatar", "Pedido explícito para encerrar o contato.");
    l.nao_contatar = true;
    l.sugestao = null;
    l.revisao = null;
  }
  if (["mensagem", "audio", "ligacao", "resumo_ligacao"].includes(e.tipo)) {
    l.ultimo_contato = e.em;
    if (
      e.autor.papel === "sdr" &&
      e.direcao === "saida" &&
      !l.primeiro_contato
    ) {
      l.primeiro_contato = e.em;
      if (!l.nao_contatar) mover("contatado", "Primeiro contato real da SDR.");
    }
    if (
      e.autor.papel === "lead" &&
      e.direcao === "entrada" &&
      l.primeiro_contato &&
      !l.primeira_resposta
    ) {
      l.primeira_resposta = e.em;
      if (!l.nao_contatar)
        mover("respondido", "Primeira resposta após o contato.");
    }
  }
  if (e.tipo === "entrada") mover("novo", "Entrada por " + l.origem + ".");
  if (e.tipo === "bant") {
    l.formulario = p.formulario;
    l.bant_fora = !dentroDoCriterio(l.formulario, r);
    if (!l.bant_fora && !l.nao_contatar)
      mover(
        "qualificacao",
        "Formulário dentro do critério configurado (a definir).",
      );
  }
  if (e.tipo === "requalificacao") {
    if (!e.texto.trim())
      throw new Error("Registre como a requalificação foi tentada.");
    l.requalificado = true;
  }
  if (e.tipo === "analise") {
    const a = p.analise as Analise;
    if (!a || a.lead_id !== l.id) throw new Error("Análise incompatível.");
    if (
      a.sugestao.etapa &&
      !["qualificacao", "perdido", "desqualificado", "agora_nao"].includes(
        a.sugestao.etapa,
      )
    )
      throw new Error("A IA não pode sugerir esta etapa.");
    l.analise = a;
    l.sugestao = null;
    l.revisao = null;
    if (a.sugestao.etapa && !l.nao_contatar) {
      const s = { ...a.sugestao, em: e.em };
      const evidencias = l.eventos.map((x) => x.texto).join("\n");
      const comprovada = !!s.trecho && evidencias.includes(s.trecho);
      if (s.confianca < r.confiancaMinima || !comprovada) {
        l.revisao = s;
        l.sugestao = null;
      } else {
        l.sugestao = s;
        l.revisao = null;
      }
    }
  }
  if (e.tipo === "aceitar_sugestao") {
    const s = l.sugestao;
    if (!s || !s.etapa) throw new Error("Não há sugestão disponível.");
    if (s.etapa === "desqualificado" && !l.requalificado)
      throw new Error(
        "Registre a tentativa de requalificação antes de desqualificar.",
      );
    if (
      s.etapa === "perdido" &&
      (!s.motivo_perda || !MOTIVOS.includes(s.motivo_perda))
    )
      throw new Error("Escolha um motivo de perda válido.");
    if (
      s.etapa === "agora_nao" &&
      (!s.data_retorno ||
        !Number.isFinite(ms(s.data_retorno)) ||
        ms(s.data_retorno) <= ms(e.em))
    )
      throw new Error("Agora não exige uma data futura de retorno.");
    if (rank(s.etapa) >= 0 && rank(l.etapa) > rank(s.etapa))
      throw new Error("Retrocesso exige movimento manual com motivo.");
    mover(s.etapa, s.motivo, "ia_aceita");
    l.motivo_perda = s.motivo_perda;
    l.data_retorno = s.data_retorno;
    l.sugestao = null;
  }
  if (e.tipo === "rejeitar_sugestao") {
    if (!p.motivo?.trim())
      throw new Error("Informe o motivo para recusar a sugestão.");
    l.sugestao = null;
    l.revisao = null;
  }
  if (e.tipo === "mover_sdr") {
    if (!p.motivo?.trim()) throw new Error("Informe o motivo do movimento.");
    if (p.etapa === "perdido" && !MOTIVOS.includes(p.motivo_perda))
      throw new Error("Escolha o motivo de perda.");
    if (p.etapa === "desqualificado" && !l.requalificado)
      throw new Error("Registre a tentativa de requalificação.");
    if (
      p.etapa === "agora_nao" &&
      (!p.data_retorno ||
        !Number.isFinite(ms(p.data_retorno)) ||
        ms(p.data_retorno) <= ms(e.em))
    )
      throw new Error("Informe uma data futura de retorno.");
    mover(p.etapa, p.motivo, "sdr");
    if (p.motivo_perda) l.motivo_perda = p.motivo_perda;
    if (p.data_retorno) l.data_retorno = p.data_retorno;
  }
  if (e.tipo === "agenda") {
    if (l.nao_contatar) throw new Error("Agendamento bloqueado pelo opt-out.");
    const retomadaManual = p.retomada_manual === true;
    // Retomar uma saída ou voltar de uma etapa posterior é decisão da SDR.
    // Validamos antes de criar a call para não registrar agenda sem autorização.
    if (retomadaManual) {
      if (e.autor.papel !== "sdr")
        throw new Error("Retomada de etapa exige a SDR.");
      if (typeof p.motivo !== "string" || !p.motivo.trim())
        throw new Error("Informe o motivo da retomada antes de agendar.");
    }
    if (
      !p.call_id ||
      !p.inicio ||
      !Number.isFinite(ms(p.inicio)) ||
      ms(p.inicio) < ms(e.em)
    )
      throw new Error("Informe uma call e horário válido.");
    if (p.call_pai) {
      const pai = l.calls.find((c) => c.id === p.call_pai);
      if (!pai) throw new Error("Call original não encontrada.");
      if (e.autor.papel !== "sdr")
        throw new Error("Reagendamento exige a SDR.");
      if (pai.status === "agendada") pai.status = "reagendada";
    }
    if (!l.calls.some((c) => c.id === p.call_id))
      l.calls.push({
        id: p.call_id,
        inicio: p.inicio,
        criada_em: e.em,
        status: "agendada",
        closer: p.closer || "Closer de demonstração",
        decisor_confirmado: !!p.decisor_confirmado,
        ...(["confirmado", "sozinho", "pendente"].includes(p.decisor) ? { decisor: p.decisor } : {}),
        call_pai: p.call_pai,
      });
    mover(
      "agendado",
      retomadaManual
        ? p.motivo.trim()
        : p.call_pai
          ? "Reagendamento solicitado pela SDR."
          : "Call criada na agenda.",
      retomadaManual || p.call_pai ? "sdr" : "sistema",
    );
  }
  if (e.tipo === "marcar_call") {
    const call = l.calls.find((c) => c.id === p.call_id);
    if (!call) throw new Error("Call não encontrada.");
    if (call.status !== "agendada")
      throw new Error("Esta call já foi marcada.");
    if (p.status === "cancelada") {
      // Reunião de 13/11: call cancelada volta para Aguardando agendamento.
      if (!p.motivo?.trim()) throw new Error("Informe o motivo do cancelamento.");
      call.status = "cancelada";
      call.marcada_em = e.em;
      const outra = l.calls.some((c) => c.id !== call.id && c.status === "agendada");
      if (!outra && l.etapa === "agendado") mover("qualificacao", `Call cancelada: ${p.motivo.trim()}`, "sdr");
    } else {
      if (ms(call.inicio) > ms(e.em))
        throw new Error("A call ainda não aconteceu.");
      if (!["realizada", "no_show"].includes(p.status))
        throw new Error("Marque realizada, no-show ou cancelada.");
      call.status = p.status;
      call.marcada_em = e.em;
      mover(
        p.status === "realizada" ? "call_feita" : "no-show",
        automatica ? "Marcado sozinho pela presença na sala da reunião." : "Comparecimento marcado pela SDR.",
        automatica ? "sistema" : "sdr",
      );
    }
  }
  if (e.tipo === "pagamento") {
    if (
      !p.pagamento_id ||
      !Number.isFinite(p.valor) ||
      !(p.valor > 0) ||
      !l.calls.some((c) => c.id === p.call_id)
    )
      throw new Error(
        "Pagamento ou sinal precisa de valor positivo e vínculo com uma call.",
      );
    if (p.tipo && !["sinal", "restante", "venda"].includes(p.tipo)) throw new Error("Tipo de pagamento inválido.");
    if (!l.pagamentos.some((x) => x.id === p.pagamento_id)) {
      l.pagamentos.push({
        id: p.pagamento_id,
        call_id: p.call_id,
        valor: p.valor,
        em: e.em,
        ...(p.tipo ? { tipo: p.tipo } : {}),
      });
      l.recebido += p.valor;
      if (!l.nao_contatar)
        mover("vendido", "Pagamento ou sinal registrado e vinculado à call.");
    }
  }
  if (e.tipo === "ligacao" && p.resultado !== undefined) {
    // Reunião de 13/11: resultado da ligação, coerente com a atendida.
    const atendidas = ["agendou", "conversou", "sem_interesse"],
      perdidas = ["nao_atendeu", "caixa_postal"];
    if (![...atendidas, ...perdidas].includes(p.resultado)) throw new Error("Resultado de ligação inválido.");
    if (atendidas.includes(p.resultado) !== !!e.atendida) throw new Error("O resultado não bate com a ligação atendida.");
  }
  if (e.tipo === "indicacao") {
    // Reunião de 13/11: pedido de indicação registrado pela SDR.
    if (p.acao !== "pediu") throw new Error("Ação de indicação inválida.");
    if (!["sdr", "gestor"].includes(e.autor.papel)) throw new Error("O pedido de indicação é registrado pela SDR.");
    if (l.nao_contatar) throw new Error("Contato bloqueado: o lead pediu para parar.");
  }
  if (e.tipo === "sinal") {
    // Reunião de 13/11: desistência e recuperação do sinal, pela SDR ou pelo gestor.
    if (!["sdr", "gestor"].includes(e.autor.papel)) throw new Error("Desistência e recuperação são registradas pela SDR ou pelo gestor.");
    if (!l.pagamentos.length) throw new Error("Este lead não pagou sinal.");
    if (p.acao === "desistiu") {
      if (!p.motivo?.trim()) throw new Error("Informe o motivo da desistência.");
      if (p.motivo_perda && !MOTIVOS.includes(p.motivo_perda)) throw new Error("Escolha um motivo de perda válido.");
      mover("perdido", `Desistiu do sinal: ${p.motivo.trim()}`, "sdr");
      l.motivo_perda = p.motivo_perda || "outro";
    } else if (p.acao === "recuperou") {
      mover("vendido", "Recuperou o sinal.", "sdr");
      l.motivo_perda = null;
    } else if (p.acao !== "nao_recuperou") throw new Error("Ação de sinal inválida.");
  }
  if (e.tipo === "plantao") {
    // Plantão fora do horário (reunião de 13/11): a SDR que assume vira dona do lead.
    if (p.acao !== "assumiu") throw new Error("Ação de plantão inválida.");
    if (e.autor.papel !== "sdr") throw new Error("Quem assume o lead é a SDR.");
    if (l.nao_contatar) throw new Error("Lead pediu para parar.");
    if (l.primeiro_contato) throw new Error("Este lead já recebeu o primeiro contato.");
    l.sdr_id = e.autor.id;
  }
  if (e.tipo === "troca_sdr") {
    if (!["sistema", "gestor"].includes(e.autor.papel))
      throw new Error("A troca de SDR é feita pelo sistema ou pelo gestor.");
    if (l.nao_contatar) throw new Error("Lead pediu para parar: não troca de SDR.");
    if (p.banco) mover("banco", e.texto || "Segunda SDR sem resposta.");
    else {
      if (!p.para || p.para === l.sdr_id) throw new Error("Escolha outra SDR para receber o lead.");
      if (!EQUIPE.some((s) => s.id === p.para && s.papel === "sdr")) throw new Error("SDR de destino inválida.");
      l.sdr_id = p.para;
    }
  }
  if (
    e.tipo === "cadencia" &&
    (p.dia === 14 || p.fim_cadencia === true) &&
    p.sem_resposta &&
    // A primeira vez que acaba a cadência sem resposta, o lead troca de SDR (reunião de 13/11).
    !p.troca_pendente &&
    !["vendido", "perdido", "desqualificado", "agora_nao", "banco"].includes(
      l.etapa,
    ) &&
    !l.nao_contatar
  )
    mover(
      "banco",
      p.fim_cadencia
        ? `Cadência encerrada sem resposta (D${p.dia}).`
        : "Cadência D14 encerrada sem resposta.",
    );
  if (e.tipo === "edicao_sdr") {
    if (!p.campo) throw new Error("Campo inválido.");
    l.edicoes[p.campo] = { valor: p.valor, em: e.em, autor: e.autor.nome };
    if (
      [
        "nome",
        "especialidade",
        "cidade",
        "origem",
        "telefone",
        "email",
        "sdr_id",
        "formulario",
        // Reunião de 13/11: quem indicou (código do indicador ou cliente da base).
        "ref",
        "indicado_por",
      ].includes(p.campo)
    )
      (l as any)[p.campo] = p.valor;
    if (p.campo === "formulario")
      l.bant_fora = !dentroDoCriterio(l.formulario, r);
  }
  l.eventos.push(e);
  return l;
}
export function fatosEfetivos(l: Lead): Fatos | null {
  const vazio: Fatos = {
    bant: Object.fromEntries(
      ["orcamento", "decisor", "necessidade", "prazo"].map((k) => [
        k,
        {
          status: "nao_colhido",
          resumo: "",
          validado_na_conversa: false,
          trecho: "",
        },
      ]),
    ) as Fatos["bant"],
    decisores: [],
    dor: { texto: "", trecho: "" },
    desejo: { texto: "", trecho: "" },
    objecoes: [],
    especialidade: "",
    cidade: "",
    quem_indicou: { nome: "", trecho: "" },
    proximo_passo: { acao: "", data: "", trecho: "" },
  };
  const f = structuredClone(l.analise?.fatos || vazio);
  for (const [campo, edit] of Object.entries(l.edicoes)) {
    if (!campo.startsWith("fatos.")) continue;
    const partes = campo.slice(6).split(".");
    let alvo: any = f;
    for (const p of partes.slice(0, -1)) alvo = alvo[p] ??= {};
    alvo[partes.at(-1)!] = edit.valor;
  }
  return f;
}
export function hidratar(seed: SeedLead, r: Regua = REGUA) {
  return seed.eventos.reduce(
    (l, e) => aplicarEvento(l, e, r),
    iniciarLead(seed),
  );
}
