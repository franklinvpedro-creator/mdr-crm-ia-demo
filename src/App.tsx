import { UiSession } from "./components/UiSession";
import { useState, useEffect, useMemo, useRef, type CSSProperties } from "react";
import fundoEscuro from "./assets/verdelo-room.jpg";
import fundoEscuroBlur from "./assets/verdelo-room-blur.jpg";
import fundoClaro from "./assets/verdelo-day.jpg";
import fundoClaroBlur from "./assets/verdelo-day-blur.jpg";
import { useContagem, useDeslizantes, useFlash, useMagnetico, usePilulaMenu } from "./efeitos";
import { resumoPorScript } from "./regras/uso";
import {
  BrainCircuit,
  LayoutDashboard,
  Columns3,
  MessagesSquare,
  Sun,
  Moon,
  RotateCcw,
  ChevronRight,
  Check,
  SlidersHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  AlertCircle,
  ArrowRight,
  Undo2,
  ScrollText,
  Palette,
} from "lucide-react";
import { callsIniciais } from "./dados/calls";
import type { CallAnalisada } from "./regras/objecoes-calls";
import { criarBase } from "./dados";
import { aplicarTrocas, desfazerTroca, followupsSemResposta, trocasFeitas } from "./regras/trocas";
import { TrocasSdr } from "./components/TrocasSdr";
import { Plantao } from "./components/Plantao";
import { aplicarMarcacoes } from "./regras/calls";
import { aplicarSinaisDemo } from "./regras/sinal";
import { aplicarIndicacoesDemo } from "./regras/indicacao";
import { RESULTADOS_LIGACAO, atendeu, comEventosNoMeio, eventosLigacaoDemo, nomeResultadoLigacao, type ResultadoLigacao } from "./regras/ligacoes";
import { eventosProvaDemo } from "./regras/provas";
import { ABORDAGENS, TAG_SOCIAL, avancarAbordagem, passarParaSdr, type Abordagem } from "./regras/social-seller";
import type { SessaoDiscador } from "./regras/discador";
import { Ligacoes, type AcoesDiscador } from "./components/Ligacoes";
import { TelaSocialSeller } from "./components/TelaSocialSeller";
import { RESPOSTAS_DECISOR, type RespostaDecisor } from "./regras/qualificacao";
import { ProvasSociais } from "./components/ProvasSociais";
import { AgendaCloser } from "./components/AgendaCloser";
import { PainelReuniao } from "./components/PainelReuniao";
import { closerDe, horariosLivres, textoHorario, validarAgendamento } from "./regras/agenda-crm";
/** ISO para o campo datetime-local, no fuso de Fortaleza. */
const paraCampo = (iso?: string) => (iso ? new Date(new Date(iso).getTime() - 3 * 3600000).toISOString().slice(0, 16) : "");
import type { Lead, Evento, Etapa } from "./modelo";
import { REGUA, EQUIPE, ETAPAS, SAIDAS, MOTIVOS, nomeEtapa } from "./config";
import { aplicarEvento } from "./regras/motor";
import { planejarMovimento } from "./regras/movimentacao";
import { filtrosIniciais, filtrar } from "./regras/metricas";
import { PainelAquisicao } from "./components/PainelAquisicao";
import { Instagram } from "./components/Instagram";
import { AgendaCalls } from "./components/AgendaCalls";
import { BaseParada } from "./components/BaseParada";
import { BibliotecaObjecoes } from "./components/BibliotecaObjecoes";
import { payloadReagendar } from "./regras/agenda";
import { AtSign, Clapperboard, Gift, Megaphone, PhoneCall } from "lucide-react";
import { Indicacoes } from "./components/Indicacoes";
import { Conteudo } from "./components/Conteudo";
import { alertasSemResposta } from "./regras/resposta5min";
import { passaFiltro } from "./regras/inbox";
import { Kanban } from "./components/Kanban";
import { Painel } from "./components/Painel";
import {
  Conversas,
  type AcoesConversa,
  type Dialogos,
} from "./components/Conversas";
import { EditorFicha } from "./components/Ficha";
import { Modal, Pill, data } from "./components/ui";
import scriptsJson from "./dados/scripts.json";
import type { Papel, Script } from "./regras/scripts";
import { TelaScripts, type AbaScripts } from "./components/TelaScripts";
import { Cadencias } from "./components/Cadencias";
import { Prospeccao, type AcoesFila } from "./components/Prospeccao";
import { Playbook } from "./components/Playbook";
import { playbookInicial, type Playbook as TPlaybook } from "./regras/playbook";
import { contextoDoLead, preencher } from "./regras/scripts";
import { hidratar } from "./regras/motor";
import { Crosshair } from "lucide-react";
import { cadenciasIniciais, definirCadencias, type Cadencia } from "./regras/cadencias";

import { MdrOSAprendizados } from "./components/MdrOSAprendizados";
import { memoriaInicial } from "./dados/mdros";
import type { EstadoMemoriaOS, EstrategiaOS } from "./regras/mdros/memoria-tipos";
import { criarRegistro, registrarPergunta, marcarFeedback, resumirAprendizados, aprovarEstrategia, descartarEstrategia, dicasParaUsuario } from "./regras/mdros/aprendizado";
import { MdrOS } from "./components/MdrOS";
import { responder, type AcaoOS, type TrocaOS, type UsuarioOS } from "./regras/mdros";
import { mascarar } from "./regras/mdros/privacidade";

const scriptsIniciais = () => structuredClone(scriptsJson) as Script[];

type View = "mdros" | "conversas" | "prospeccao" | "ligacoes" | "kanban" | "instagram" | "social" | "conteudo" | "indicacoes" | "scripts" | "painel";
type Dialogo = {
  tipo:
    | "mover"
    | "recusar"
    | "contato"
    | "resumo"
    | "requalificar"
    | "agenda"
    | "pagamento"
    | "comparecimento"
    | "ligacao"
    | "cancelar"
    | "desistencia";
  lead: string;
  dia?: number;
  etapa?: Etapa;
  callId?: string;
  status?: "realizada" | "no_show";
  inicio?: string;
  motivo?: string;
  /** Ação vinda da fila da Prospecção. */
  fila?: boolean;
  /** Pagamento: sinal ou restante (reunião de 13/11). */
  pagamento?: "sinal" | "restante";
};
/** A última ação local pode ser desfeita: um lead ou a base inteira. */
type Desfazer =
  | { tipo: "osMemoria"; antes: EstadoMemoriaOS }
  | { tipo: "lead"; id: string; antes: Lead; eventoId: string }
  | { tipo: "reset"; leads: Lead[]; scripts: Script[]; cadencias: Cadencia[]; calls: CallAnalisada[]; osChat: TrocaOS[]; osQuem: string; playbook: TPlaybook; osMemoria: EstadoMemoriaOS }
  | { tipo: "scripts"; antes: Script[] }
  | { tipo: "cadencias"; antes: Cadencia[] }
  | { tipo: "leads"; antes: Lead[] }
  | { tipo: "playbook"; antes: TPlaybook }
  | { tipo: "abordagens"; antes: Abordagem[] }
  | { tipo: "social"; leads: Lead[]; abordagens: Abordagem[] };

const TELA_CHEIA: View[] = ["conversas"];
/** Lead aberto na primeira tela: o que está mais quente na fila. */
const INICIAL = "L-0012";
type Visual = "verdelo" | "esmeralda";
// Cada HTML abre na opção que lhe deu nome. Trocar o visual não reinicia os dados.
const VISUAL_INICIAL: Visual = document.querySelector('meta[name="mdr-visual"]')?.getAttribute("content") === "esmeralda" ? "esmeralda" : "verdelo";

function aviso(tipo: Evento["tipo"], payload: Record<string, any>, antes: Lead, depois: Lead) {
  const mudou =
    antes.etapa !== depois.etapa
      ? ` ${nomeEtapa(antes.etapa)} → ${nomeEtapa(depois.etapa)}.`
      : "";
  const base: Partial<Record<Evento["tipo"], string>> = {
    mensagem: payload.followup_dia
      ? `Follow-up D${payload.followup_dia} registrado. Nada foi enviado ao lead.`
      : "Mensagem registrada na conversa. Nada foi enviado ao lead.",
    ligacao: payload.resultado
      ? `Ligação registrada: ${nomeResultadoLigacao(payload.resultado).toLowerCase()}.${payload.resultado === "agendou" ? " Marque a call na agenda." : ""}`
      : payload.atendida
        ? "Ligação registrada na conversa."
        : "Ligação não atendida registrada.",
    resumo_ligacao: "Resumo falado salvo. A IA lê junto com a conversa.",
    aceitar_sugestao: "Sugestão da IA aceita.",
    rejeitar_sugestao: "Sugestão recusada. A etapa continua a mesma.",
    mover_sdr: "Etapa alterada pela SDR.",
    agenda: payload.call_pai ? "Call reagendada." : "Call agendada.",
    marcar_call:
      payload.status === "cancelada"
        ? "Call cancelada. O lead voltou para Aguardando agendamento."
        : payload.status === "realizada"
          ? "Call marcada como realizada."
          : "No-show registrado.",
    pagamento: payload.tipo === "restante" ? "Restante registrado: venda fechada." : "Sinal registrado e vinculado à call.",
    sinal:
      payload.acao === "desistiu"
        ? "Desistência registrada. A recuperação entra nas tarefas."
        : payload.acao === "recuperou"
          ? "Sinal recuperado."
          : "Recuperação sem sucesso registrada.",
    requalificacao: "Requalificação registrada.",
    indicacao: "Pedido de indicação registrado. Conta no painel da SDR.",
    edicao_sdr: ["ref", "indicado_por"].includes(payload.campo)
      ? "Quem indicou registrado. O ranking de Indicações foi atualizado."
      : payload.campo === "origem" && antes.origem === "Revisar origem"
        ? `Origem classificada: ${payload.valor}. O lead saiu de Revisar origem.`
        : undefined,
  };
  return (base[tipo] || "Registrado pela SDR. O histórico e o painel foram atualizados.") + mudou;
}

/** Base da demonstração com as trocas automáticas de SDR já aplicadas (reunião de 13/11). */
const baseOperacional = () =>
  aplicarTrocas(aplicarIndicacoesDemo(aplicarSinaisDemo(aplicarMarcacoes(comEventosNoMeio(criarBase(), [...eventosLigacaoDemo(), ...eventosProvaDemo()]))))).leads;

export default function App() {
  const [leads, setLeads] = useState(baseOperacional),
    [manterTroca, setManterTroca] = useState<Set<string>>(() => new Set()),
    [view, setView] = useState<View>("mdros"),
    [osQuem, setOsQuem] = useState("gestor-1"),
    [osChat, setOsChat] = useState<TrocaOS[]>([]),
    [osAncora, setOsAncora] = useState<string | null>(null),
    [selected, setSelected] = useState(INICIAL),
    [filtros, setFiltros] = useState(filtrosIniciais),
    [editor, setEditor] = useState(false),
    [dialog, setDialog] = useState<Dialogo | null>(null),
    [reset, setReset] = useState(0),
    [toast, setToast] = useState(""),
    [regua, setRegua] = useState(false),
    [aparencia, setAparencia] = useState(false),
    [scripts, setScripts] = useState(scriptsIniciais),
    [callsBiblioteca, setCallsBiblioteca] = useState(callsIniciais),
    [perfil, setPerfil] = useState<Papel>("gestor"),
    [abaScripts, setAbaScripts] = useState<AbaScripts>("biblioteca"),
    [abrirScript, setAbrirScript] = useState<string | null>(null),
    [cadencias, setCadencias] = useState(cadenciasIniciais),
    [playbook, setPlaybook] = useState(playbookInicial),
    [novoScript, setNovoScript] = useState<{ base: Partial<Script>; n: number } | null>(null),
    [abordagens, setAbordagens] = useState<Abordagem[]>(ABORDAGENS),
    [discador, setDiscador] = useState<SessaoDiscador | null>(null),
    [antesDiscador, setAntesDiscador] = useState<Lead[] | null>(null),
    [sdrDiscador, setSdrDiscador] = useState("sdr-1"),
    [entrada, setEntrada] = useState<{ lead: string; texto: string; script?: { id: string; versao: number; titulo: string } } | null>(null);
  const [osMemoria,setOsMemoria]=useState(()=>memoriaInicial());
  const quemOS = EQUIPE.find(p => p.id === osQuem)! as UsuarioOS;
  const perguntarOS = (texto: string) => {
    if (!texto.trim()) return;
    const {resposta,entendimento} = responder(texto, quemOS, {leads,scripts,cadencias,calls:callsBiblioteca,regua:REGUA,memoria:osMemoria,abordagens});
    const id=crypto.randomUUID();
    setOsChat(h => [...h,{id,usuario_id:quemOS.id,pergunta:mascarar(texto.trim()),resposta,ajudou:null}]);
    setOsMemoria(m=>registrarPergunta(m,criarRegistro(id,texto,quemOS,REGUA.agora,entendimento,resposta)));
  };
  const aprendizadosOS=resumirAprendizados(osMemoria,quemOS,REGUA.agora,undefined,scripts);
  const dicasOS=dicasParaUsuario(osMemoria,quemOS);
  const decidirOS=(e:EstrategiaOS,tipo:"aprovar"|"descartar",texto="")=>{
    try {
      const novo=tipo === "aprovar"?aprovarEstrategia(osMemoria,e,quemOS,REGUA.agora,texto):descartarEstrategia(osMemoria,e,quemOS,REGUA.agora,texto);
      setDesfazer({tipo:"osMemoria",antes:osMemoria});setOsMemoria(novo);
      avisar(tipo === "aprovar"?"Estratégia aprovada. Scripts e cadências continuam sujeitos à edição e aprovação próprias.":"Estratégia descartada com motivo.");
    } catch(e) {avisar((e as Error).message,true);}
  };
  const executarOS = (acao: AcaoOS) => {
    if (acao.pergunta) return perguntarOS(acao.pergunta);
    if (acao.lead_id) {
      const alvo=leads.find(l=>l.id===acao.lead_id);
      if (!alvo || (quemOS.papel === "sdr" && alvo.sdr_id !== quemOS.id)) return;
      abrir(alvo.id);
      return;
    }
    if (acao.aba) {setAbaScripts(acao.aba);setPerfil(quemOS.papel);}
    if (acao.destino === "aprendizados") {irPara("mdros");setOsAncora("mdros-aprendizados");return;}
    // A SDR que pergunta abre o discador dela (sem trocar uma sessão em andamento).
    if (acao.destino === "ligacoes" && quemOS.papel === "sdr" && (!discador || discador.estado === "fim")) setSdrDiscador(quemOS.id);
    if (acao.destino) irPara(acao.destino);
    if (acao.ancora) setOsAncora(acao.ancora);
  };
  useEffect(() => {
    if (!osAncora) return;
    const t=requestAnimationFrame(()=>{
      const el=document.querySelector(`[data-testid="${osAncora}"]`);
      el?.scrollIntoView({block:"start",behavior:"instant"});
      setOsAncora(null);
    });
    return ()=>cancelAnimationFrame(t);
  },[view,osAncora]);
  // As regras de follow-up leem a cadência em uso (editada pelo gestor).
  definirCadencias(cadencias);
  // Telas de conversa começam com o menu recolhido; o funil e o painel, aberto.
  // A escolha da pessoa vale para cada tipo de tela.
  const [recolhido, setRecolhido] = useState({ normal: false, cheia: true });
  const [actionError, setActionError] = useState("");
  const [visual, setVisual] = useState<Visual>(VISUAL_INICIAL);
  useEffect(() => { document.documentElement.dataset.visual = visual; }, [visual]);
  const [toastError, setToastError] = useState(false);
  const [desfazer, setDesfazer] = useState<Desfazer | null>(null);
  useEffect(() => setActionError(""), [dialog]);
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    try {
      // O vidro escuro é o padrão. A chave nova ignora a escolha antiga de claro.
      return localStorage.getItem("mdr-demo-tema-vidro") === "light" ? "light" : "dark";
    } catch {
      return "dark";
    }
  });
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("mdr-demo-tema-vidro", theme);
    } catch {}
  }, [theme]);
  const [vidro, setVidro] = useState(() => {
    try {
      const salvo = localStorage.getItem("mdr-demo-vidro");
      return salvo === null ? 50 : Math.max(0, Math.min(100, Number(salvo) || 0));
    } catch { return 50; }
  });
  useEffect(() => {
    document.documentElement.style.setProperty("--vd-frost", String(vidro / 100));
    try { localStorage.setItem("mdr-demo-vidro", String(vidro)); } catch {}
  }, [vidro]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 6000);
    return () => clearTimeout(t);
  }, [toast]);
  const lead = leads.find((l) => l.id === selected) || leads[0];
  // O discador registra em sequência: lê sempre a base mais nova.
  const leadsRef = useRef(leads);
  leadsRef.current = leads;
  const navRef = useRef<HTMLElement>(null),
    pillRef = useRef<HTMLSpanElement>(null);
  const [abrindo, setAbrindo] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setAbrindo(false), 1200);
    return () => clearTimeout(t);
  }, []);
  useMagnetico();
  useDeslizantes();
  useFlash();
  useContagem(`${view}-${reset}`, 260);
  /** A navegação é imediata. A entrada anima sem enfileirar cliques ou prender o foco. */
  const posicoesDeLeitura = useRef<Partial<Record<View, number>>>({});
  const irPara = (v: View) => {
    const main = document.querySelector<HTMLElement>(".main");
    posicoesDeLeitura.current[view] = main?.scrollTop || 0;
    setView(v);
    window.scrollTo(0, 0);
    requestAnimationFrame(() => document.querySelector(".main")?.scrollTo(0, posicoesDeLeitura.current[v] || 0));
  };
  const abrir = (id: string) => {
    setSelected(id);
    irPara("conversas");
  };
  const evento = (
    l: Lead,
    tipo: Evento["tipo"],
    payload: Record<string, any> = {},
    texto = "",
  ): Evento => {
    const palavras = texto.trim().split(/\s+/).filter(Boolean).length;
    return {
      id: `local-${crypto.randomUUID()}`,
      lead_id: l.id,
      tipo,
      em: REGUA.agora,
      canal: ["agenda", "marcar_call"].includes(tipo)
        ? "agenda"
        : tipo === "pagamento"
          ? "pagamento"
          : ["mensagem", "ligacao", "resumo_ligacao", "requalificacao"].includes(tipo)
            ? "whatsapp"
            : "sistema",
      direcao: ["mensagem", "ligacao"].includes(tipo) ? "saida" : "interno",
      autor: EQUIPE.find((s) => s.id === l.sdr_id)!,
      texto,
      ...(tipo === "ligacao"
        ? { atendida: !!payload.atendida, duracao: Number(payload.duracao) || 0 }
        : {}),
      ...(tipo === "resumo_ligacao" ? { duracao: Math.max(8, Math.round(palavras / 2.4)) } : {}),
      payload,
    };
  };
  const agir = (
    id: string,
    tipo: Evento["tipo"],
    payload: Record<string, any> = {},
    texto = "",
  ) => {
    try {
      const l = leads.find((x) => x.id === id)!;
      const e = evento(l, tipo, payload, texto);
      const proximo = aplicarEvento(l, e);
      setLeads((ls) => ls.map((x) => (x.id === id ? proximo : x)));
      setDesfazer({ tipo: "lead", id, antes: l, eventoId: e.id });
      setToastError(false);
      setActionError("");
      setToast(aviso(tipo, payload, l, proximo));
      return true;
    } catch (err) {
      setToastError(true);
      setActionError((err as Error).message);
      setToast((err as Error).message);
      return false;
    }
  };
  const desfazerUltima = () => {
    if (!desfazer) return;
    if (desfazer.tipo === "osMemoria") {
      // Desfazer uma decisão preserva perguntas e avaliações feitas depois dela.
      setOsMemoria(atual=>({...atual,decisoes:desfazer.antes.decisoes}));
      setToast("Decisão desfeita. Os aprendizados voltaram ao estado anterior.");
    } else if (desfazer.tipo === "lead") {
      const { id, antes } = desfazer;
      setLeads((ls) => ls.map((x) => (x.id === id ? antes : x)));
      setToast("Ação desfeita. O lead voltou ao estado anterior.");
    } else if (desfazer.tipo === "playbook") {
      setPlaybook(desfazer.antes);
      setToast("Ação desfeita. O playbook voltou ao estado anterior.");
    } else if (desfazer.tipo === "leads") {
      setLeads(desfazer.antes);
      setToast("Ação desfeita. Os leads voltaram ao estado anterior.");
    } else if (desfazer.tipo === "cadencias") {
      setCadencias(desfazer.antes);
      setToast("Ação desfeita. A cadência voltou ao estado anterior.");
    } else if (desfazer.tipo === "scripts") {
      setScripts(desfazer.antes);
      setToast("Ação desfeita. Os scripts voltaram ao estado anterior.");
    } else if (desfazer.tipo === "abordagens") {
      setAbordagens(desfazer.antes);
      setToast("Ação desfeita. As abordagens voltaram ao estado anterior.");
    } else if (desfazer.tipo === "social") {
      setLeads(desfazer.leads);
      setAbordagens(desfazer.abordagens);
      setToast("Ação desfeita. O lead saiu do CRM e a abordagem voltou para Em conversa.");
    } else {
      setLeads(desfazer.leads);
      setScripts(desfazer.scripts);
      setCadencias(desfazer.cadencias);
      setCallsBiblioteca(desfazer.calls);
      setOsChat(desfazer.osChat);
      setOsMemoria(desfazer.osMemoria);
      setOsQuem(desfazer.osQuem);
      setPlaybook(desfazer.playbook);
      setToast("Alterações da demonstração restauradas.");
    }
    setToastError(false);
    setDesfazer(null);
  };
  const solicitarMovimento = (l: Lead, etapa?: Etapa) => {
    const plano = planejarMovimento(l, etapa);
    if (plano.tipo === "bloqueado") {
      setToastError(true);
      setActionError(plano.mensagem || "Não foi possível mover este lead.");
      setToast(plano.mensagem || "Não foi possível mover este lead.");
      return;
    }
    setDialog({
      tipo: plano.tipo === "marcar_call" ? "comparecimento" : plano.tipo,
      lead: l.id,
      etapa,
      callId: plano.tipo === "marcar_call" ? plano.callId : undefined,
      status: plano.tipo === "marcar_call" ? plano.status : undefined,
    });
  };
  const reiniciar = () => {
    setDesfazer({ tipo: "reset", leads, scripts, cadencias, calls: callsBiblioteca, osChat, osQuem, playbook, osMemoria });
    setToastError(false);
    setLeads(baseOperacional());
    setManterTroca(new Set());
    setAbordagens(ABORDAGENS);
    setDiscador(null);
    setAntesDiscador(null);
    setScripts(scriptsIniciais());
    setCallsBiblioteca(callsIniciais());
    setOsChat([]);
    setOsMemoria(memoriaInicial());
    setOsQuem("gestor-1");
    setCadencias(cadenciasIniciais());
    setPlaybook(playbookInicial());
    setFiltros(filtrosIniciais);
    setSelected(INICIAL);
    setReset((x) => x + 1);
    setDialog(null);
    setEditor(false);
    setToast("Demonstração reiniciada. Todos os dados voltaram ao estado inicial.");
  };
  const alternarTema = () => setTheme(theme === "light" ? "dark" : "light");
  const avisar = (t: string, erro = false) => {
    setToastError(erro);
    setToast(t);
  };
  /** Mudança na biblioteca de scripts, com Desfazer no aviso. */
  const alterarScripts = (next: Script[], texto: string) => {
    setDesfazer({ tipo: "scripts", antes: scripts });
    setScripts(next);
    avisar(texto);
  };
  /** Evento do lead (resposta simulada na Prospecção). */
  const doLead = (l: Lead, texto: string, payload: Record<string, any>): Evento => ({
    id: `local-${crypto.randomUUID()}`,
    lead_id: l.id,
    tipo: "mensagem",
    em: REGUA.agora,
    canal: "whatsapp",
    direcao: "entrada",
    autor: { id: l.id, nome: l.nome, papel: "lead" },
    texto,
    payload,
  });
  const acoesFila: AcoesFila = {
    registrarEnvio: (x, s) => {
      if (!s) {
        avisar("Escolha um script aprovado para registrar o envio.", true);
        return false;
      }
      const { texto, faltando } = preencher(s.corpo, contextoDoLead(x.lead));
      if (faltando.length) {
        avisar(`Falta ${faltando.map((v) => `{{${v}}}`).join(", ")}. Abra a conversa para preencher.`, true);
        return false;
      }
      return agir(
        x.lead.id,
        "mensagem",
        { fila: true, script_id: s.id, versao: s.versao, editado: false, ...(x.dia !== null ? { followup_dia: x.dia } : {}) },
        texto,
      );
    },
    ligar: (x) => setDialog({ tipo: "ligacao", lead: x.lead.id, dia: x.dia ?? undefined, fila: true }),
    respondeu: (x) => {
      try {
        const l = leads.find((y) => y.id === x.lead.id)!;
        const depois = aplicarEvento(l, doLead(l, "(Simulação) O lead respondeu pelo WhatsApp.", { fila: true, simulado: true }));
        setLeads((ls) => ls.map((y) => (y.id === l.id ? depois : y)));
        setDesfazer({ tipo: "lead", id: l.id, antes: l, eventoId: depois.eventos.at(-1)!.id });
        avisar(`${x.lead.nome.split(" ")[0]} respondeu. A cadência fica pausada e a conversa vai para Responder agora.`);
      } catch (e) {
        avisar((e as Error).message, true);
      }
    },
    semResposta: (x) => {
      const fim = x.ultima;
      // Reunião de 13/11: no 8º follow-up sem resposta, a primeira vez troca de SDR em vez de ir para o Banco.
      const jaFeitos = followupsSemResposta(x.lead).quantidade;
      const trocaPendente =
        fim && !trocasFeitas(x.lead).length && x.dia !== null && jaFeitos + 1 >= (REGUA.troca?.followupsSemResposta ?? 8);
      if (
        agir(
          x.lead.id,
          "cadencia",
          { fila: true, sem_resposta: true, ...(x.dia !== null ? { dia: x.dia, followup_dia: x.dia } : {}), ...(fim ? { fim_cadencia: true } : {}), ...(trocaPendente ? { troca_pendente: true } : {}) },
          fim ? "Última etapa da cadência sem resposta." : `Sem resposta na tentativa ${x.tentativa}.`,
        )
      )
        avisar(
          trocaPendente
            ? `${x.lead.nome.split(" ")[0]} chegou a ${REGUA.troca?.followupsSemResposta ?? 8} follow-ups sem resposta. Amanhã vai para a outra SDR.`
            : fim
              ? `Sem resposta na última etapa. ${x.lead.nome.split(" ")[0]} foi para o Banco.`
              : "Sem resposta registrado. A próxima etapa da cadência segue no dia dela.",
        );
    },
    abrirConversa: (x, s) => {
      if (s && s.canal !== "ligacao") {
        const { texto } = preencher(s.corpo, contextoDoLead(x.lead));
        setEntrada({ lead: x.lead.id, texto, script: { id: s.id, versao: s.versao, titulo: s.titulo } });
      }
      abrir(x.lead.id);
    },
    lote: (itens) => {
      let atual = leads;
      let n = 0;
      for (const { item, script } of itens) {
        if (!script) continue;
        const l = atual.find((y) => y.id === item.lead.id)!;
        const { texto, faltando } = preencher(script.corpo, contextoDoLead(l));
        if (faltando.length) continue;
        try {
          const e = evento(l, "mensagem", { fila: true, lote: true, script_id: script.id, versao: script.versao, editado: false, ...(item.dia !== null ? { followup_dia: item.dia } : {}) }, texto);
          const d = aplicarEvento(l, e);
          atual = atual.map((y) => (y.id === l.id ? d : y));
          n++;
        } catch {
          /* linha ignorada: o aviso conta só as registradas */
        }
      }
      setDesfazer({ tipo: "leads", antes: leads });
      setLeads(atual);
      avisar(`${n} ${n === 1 ? "envio registrado" : "envios registrados"} em lote. Nada foi enviado ao lead.`);
    },
    importar: (seeds, nome) => {
      setDesfazer({ tipo: "leads", antes: leads });
      setLeads([...leads, ...seeds.map((s) => hidratar(s))]);
      avisar(`${seeds.length} leads da lista ${nome} entraram na fila. Nada foi enviado.`);
    },
  };
  const alterarCadencias = (next: Cadencia[], texto: string) => {
    setDesfazer({ tipo: "cadencias", antes: cadencias });
    setCadencias(next);
    avisar(texto);
  };
  const acoes: AcoesConversa = {
    abrir,
    mover: solicitarMovimento,
    aceitar: (l) => {
      agir(l.id, "aceitar_sugestao", {}, "Sugestão confirmada pela SDR.");
    },
    recusar: (l) => setDialog({ tipo: "recusar", lead: l.id }),
    marcar: (l, id, status) => {
      agir(
        l.id,
        "marcar_call",
        { call_id: id, status },
        status === "realizada" ? "SDR marcou a call como realizada." : "SDR marcou no-show.",
      );
    },
    contatar: (l, dia) => setDialog({ tipo: "contato", lead: l.id, dia }),
    agir,
    dialogo: (tipo: Dialogos, id: string, extra) => setDialog({ tipo, lead: id, ...extra }),
    editar: (id) => {
      setSelected(id);
      setEditor(true);
    },
    desfazer: desfazerUltima,
    podeDesfazer: (eventoId) => desfazer?.tipo === "lead" && desfazer.eventoId === eventoId,
    navegar: (v) => irPara(v),
    alternarTema,
    reiniciar,
    tema: theme,
  };
  /** Discador (reunião de 13/11, item 18): registros automáticos e o que a SDR faz quando o lead atende. */
  const campoAgenda = (horario?: string) => (horario ? { inicio: paraCampo(horario) } : {});
  const acoesDiscador: AcoesDiscador = {
    iniciar: (s) => {
      setAntesDiscador(leads);
      setDiscador(s);
    },
    registrar: (id, payload, texto) => {
      const l = leadsRef.current.find((x) => x.id === id);
      if (!l) return false;
      try {
        const prox = aplicarEvento(l, evento(l, "ligacao", payload, texto));
        leadsRef.current = leadsRef.current.map((x) => (x.id === id ? prox : x));
        setLeads((ls) => ls.map((x) => (x.id === id ? prox : x)));
        return true;
      } catch {
        return false;
      }
    },
    salvarAtendida: (id, payload, texto, horario) => {
      if (!agir(id, "ligacao", payload, texto)) return false;
      // A SDR marca a call na agenda do CRM, no horário escolhido na ficha.
      if (payload.resultado === "agendou") setDialog({ tipo: "agenda", lead: id, ...campoAgenda(horario) });
      return true;
    },
    agendar: (id, horario) => setDialog({ tipo: "agenda", lead: id, ...campoAgenda(horario) }),
    parar: (id, payload, texto) => {
      const l = leads.find((x) => x.id === id);
      if (!l) return false;
      try {
        const d1 = aplicarEvento(l, evento(l, "ligacao", payload, texto));
        const e2 = evento(d1, "opt_out", { origem: "ligacao", discador: true }, "Pediu na ligação para não receber mais contato.");
        const d2 = aplicarEvento(d1, e2);
        setLeads((ls) => ls.map((x) => (x.id === id ? d2 : x)));
        setDesfazer({ tipo: "lead", id, antes: l, eventoId: e2.id });
        avisar(`${l.nome.split(" ")[0]} pediu para não receber mais contato. O lead foi para Não contatar e sai de todas as filas.`);
        return true;
      } catch (err) {
        avisar((err as Error).message, true);
        return false;
      }
    },
    abrir,
    desfazerSessao: () => {
      if (!antesDiscador) return;
      setLeads(antesDiscador);
      setDiscador(null);
      setAntesDiscador(null);
      setDesfazer(null);
      avisar("Sessão do discador desfeita. As ligações registradas saíram do histórico.");
    },
  };
  const esperando = leads.filter((l) => passaFiltro(l, "responder")).length;
  // Lead novo há mais de 5 min sem mensagem da SDR (alerta do gestor).
  const alertasNovos = alertasSemResposta(leads).length;
  const metricasScripts = useMemo(() => resumoPorScript(leads, scripts), [leads, scripts]);
  const nav = [
    { id: "mdros", nome: "MDR OS", icon: BrainCircuit },
    { id: "conversas", nome: "Conversas", icon: MessagesSquare, badge: esperando },
    { id: "prospeccao", nome: "Prospecção", icon: Crosshair, badge: alertasNovos, rotulo: "leads novos sem resposta há mais de 5 min" },
    { id: "ligacoes", nome: "Ligações", icon: PhoneCall, badge: discador?.estado === "em_ligacao" ? 1 : 0, rotulo: "ligação em andamento" },
    { id: "kanban", nome: "Funil de leads", icon: Columns3 },
    { id: "instagram", nome: "Instagram", icon: AtSign },
    { id: "social", nome: "Social Seller", icon: Megaphone },
    { id: "conteudo", nome: "Conteúdo", icon: Clapperboard },
    { id: "indicacoes", nome: "Indicações", icon: Gift },
    { id: "scripts", nome: "Scripts", icon: ScrollText },
    { id: "painel", nome: "Painel de growth", icon: LayoutDashboard },
  ];
  const cheia = TELA_CHEIA.includes(view);
  const collapsed = cheia ? recolhido.cheia : recolhido.normal;
  usePilulaMenu(navRef, pillRef, view, collapsed);
  const alternarMenu = () =>
    setRecolhido((r) => (cheia ? { ...r, cheia: !r.cheia } : { ...r, normal: !r.normal }));
  return (
    <UiSession key={reset}>
    <div className="vd-fundo" aria-hidden="true" style={{ "--vd-foto": `url("${theme === "dark" ? fundoEscuro : fundoClaro}")` } as CSSProperties}>
      <div className="vd-cena" />
    </div>
    <div className="vd-janela" aria-hidden="true" style={{ "--vd-foto": `url("${theme === "dark" ? fundoEscuroBlur : fundoClaroBlur}")` } as CSSProperties}>
      <div className="vd-cena" />
    </div>
    <div className={`shell ${collapsed ? "sidebar-collapsed" : ""} ${abrindo ? "vd-abrindo" : ""}`}>
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">MDR</span>
        </div>
        <button
          className="sidebar-toggle"
          aria-label={collapsed ? "Expandir menu" : "Recolher menu"}
          onClick={alternarMenu}
        >
          {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
          <span>Recolher menu</span>
        </button>
        <nav className="nav" aria-label="Navegação principal" ref={navRef}>
          <span className="vd-navpill" ref={pillRef} aria-hidden="true" />
          {nav.map((n) => (
            <button
              key={n.id}
              className={view === n.id ? "active" : ""}
              aria-label={n.badge ? `${n.nome}, ${n.badge} ${"rotulo" in n ? n.rotulo : "esperando resposta"}` : n.nome}
              aria-current={view === n.id ? "page" : undefined}
              title={collapsed ? n.nome : undefined}
              onClick={() => irPara(n.id as View)}
            >
              <n.icon />
              <span className="nav-label">{n.nome}</span>
              {!!n.badge && <span className="nav-badge">{n.badge > 99 ? "99+" : n.badge}</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <button className="btn subtle" onClick={() => setAparencia(true)} aria-label="Aparência do sistema" title={collapsed ? "Aparência do sistema" : undefined}>
            <Palette /><span>Aparência</span>
          </button>
          <button
            className="btn subtle"
            onClick={alternarTema}
            aria-label={theme === "light" ? "Ativar modo escuro" : "Ativar modo claro"}
            title={collapsed ? (theme === "light" ? "Modo escuro" : "Modo claro") : undefined}
          >
            {theme === "light" ? <Moon /> : <Sun />}
            <span>{theme === "light" ? "Modo escuro" : "Modo claro"}</span>
          </button>
          <button
            className="btn subtle"
            onClick={reiniciar}
            aria-label="Reiniciar demo"
            title={collapsed ? "Reiniciar demo" : undefined}
          >
            <RotateCcw />
            <span>Reiniciar demo</span>
          </button>
          <button
            className="btn subtle"
            onClick={() => setRegua(true)}
            aria-label="Régua da operação"
            title={collapsed ? "Régua da operação" : undefined}
          >
            <SlidersHorizontal />
            <span>Régua da operação</span>
          </button>
          <div className="offline" title="Local, sem conexão">
            <span className="dot" />
            <span>Local, sem conexão</span>
          </div>
          <div className="user" title="Visão do gestor na demonstração">
            <span className="avatar gold">CA</span>
            <div>
              <b>Caio Alvor</b>
              <small className="muted" style={{ display: "block" }}>
                Visão do gestor
              </small>
            </div>
          </div>
        </div>
      </aside>
      <main className="main">
        {cheia ? (
          <div className="cv-host vd-tela-entra" key={view}>
            <Conversas
              key={reset}
              leads={leads}
              selected={lead.id}
              setSelected={setSelected}
              acoes={acoes}
              scripts={scripts}
              entrada={entrada}
              playbook={playbook}
              consumirEntrada={() => setEntrada(null)}
            />
          </div>
        ) : (
          <>
            <header className="topbar">
              <div className="crumb">
                <span className="workspace-name">MDR Workspace</span> <ChevronRight size={14} />
                <span>{nav.find((n) => n.id === view)?.nome}</span>
              </div>
              <div className="top-actions">
                <span className="demo-badge">
                  <span className="dot" />
                  Demonstração com dados fictícios
                </span>
              </div>
            </header>
            <div className={`page view-${view}`}>
              <div className="page-transition vd-tela-entra" key={view}>
                {view === "mdros" && <MdrOS
                  quem={quemOS} setQuem={setOsQuem} historico={osChat}
                  perguntar={perguntarOS} executar={executarOS}
                  avaliar={(id,valor)=>{
                    setOsChat(h=>h.map(t=>t.id===id && t.usuario_id===quemOS.id?{...t,ajudou:valor}:t));
                    setOsMemoria(m=>marcarFeedback(m,id,valor,quemOS));
                  }}
                  dicas={dicasOS}
                  painel={aprendizadosOS && quemOS.papel === "gestor" ? <MdrOSAprendizados dados={aprendizadosOS}
                    aprovar={(e,resposta)=>decidirOS(e,"aprovar",resposta)} descartar={(e,motivo)=>decidirOS(e,"descartar",motivo)} executar={executarOS}
                    criarScript={base=>{if(quemOS.papel!=="gestor")return;setPerfil("gestor");setAbaScripts("biblioteca");setNovoScript({base,n:Date.now()});irPara("scripts");}}
                  /> : undefined}
                />}
                {view === "kanban" && (
                  <Kanban leads={leads} filtros={filtros} setFiltros={setFiltros} acoes={acoes} />
                )}
                {view === "conteudo" && <Conteudo avisar={avisar} />}
                {view === "indicacoes" && (
                  <Indicacoes
                    leads={leads}
                    avisar={avisar}
                    abrir={abrir}
                    registrar={(id, campo, valor, texto) => agir(id, "edicao_sdr", { campo, valor }, texto)}
                  />
                )}
                {view === "instagram" && (
                  <Instagram
                    leads={leads}
                    criarLead={(seed, aviso) => {
                      setDesfazer({ tipo: "leads", antes: leads });
                      setLeads([...leads, hidratar(seed)]);
                      avisar(aviso);
                    }}
                  />
                )}
                {view === "social" && (
                  <TelaSocialSeller
                    leads={leads}
                    scripts={scripts}
                    abordagens={abordagens}
                    abrir={abrir}
                    registrar={(a) => {
                      setDesfazer({ tipo: "abordagens", antes: abordagens });
                      setAbordagens([...abordagens, a]);
                      avisar(`Abordagem a @${a.perfil} registrada. Nada foi enviado.`);
                    }}
                    avancar={(a, para) => {
                      try {
                        const novo = avancarAbordagem(a, para);
                        setDesfazer({ tipo: "abordagens", antes: abordagens });
                        setAbordagens(abordagens.map((x) => (x.id === a.id ? novo : x)));
                        avisar(`@${a.perfil} ${para === "respondeu" ? "respondeu" : "virou conversa"}. Registrado só na demo.`);
                      } catch (e) {
                        avisar((e as Error).message, true);
                      }
                    }}
                    passar={(a) => {
                      try {
                        const r = passarParaSdr(a, leads);
                        setDesfazer({ tipo: "social", leads, abordagens });
                        setLeads([...leads, hidratar(r.seed)]);
                        setAbordagens(abordagens.map((x) => (x.id === a.id ? r.abordagem : x)));
                        avisar(
                          `@${a.perfil} preencheu o formulário (simulação) e virou lead da ${EQUIPE.find((p) => p.id === r.seed.sdr_id)?.nome.split(" ")[0]}. A SDR faz o contato e marca a call. Nada foi enviado.`,
                        );
                      } catch (e) {
                        avisar((e as Error).message, true);
                      }
                    }}
                    criarScript={() => {
                      setPerfil("gestor");
                      setAbaScripts("biblioteca");
                      setNovoScript({ base: { titulo: "Direct do Social Seller", categoria: "abertura", canal: "mensagem", etapas: ["novo"], tags: [TAG_SOCIAL, "instagram"] }, n: Date.now() });
                      irPara("scripts");
                    }}
                  />
                )}
                {view === "ligacoes" && (
                  <Ligacoes
                    leads={leads}
                    scripts={scripts}
                    cadencias={cadencias}
                    sessao={discador}
                    setSessao={setDiscador}
                    sdr={sdrDiscador}
                    setSdr={setSdrDiscador}
                    acoes={acoesDiscador}
                    avisar={avisar}
                  />
                )}
                {view === "prospeccao" && (
                  <Prospeccao
                    leads={leads}
                    scripts={scripts}
                    cadencias={cadencias}
                    acoes={acoesFila}
                    avisar={avisar}
                    abrir={abrir}
                    extra={
                      <>
                        <Plantao
                          leads={leads}
                          abrir={abrir}
                          assumir={(id, sdrId) => {
                            const l = leads.find((x) => x.id === id);
                            const sdr = EQUIPE.find((x) => x.id === sdrId);
                            if (!l || !sdr) return;
                            try {
                              const e: Evento = {
                                id: `local-${crypto.randomUUID()}`,
                                lead_id: id,
                                tipo: "plantao",
                                em: REGUA.agora,
                                canal: "sistema",
                                direcao: "interno",
                                autor: { id: sdr.id, nome: sdr.nome, papel: "sdr" },
                                texto: `${sdr.nome.split(" ")[0]} assumiu o lead no plantão.`,
                                payload: { acao: "assumiu" },
                              };
                              const prox = aplicarEvento(l, e);
                              setLeads((ls) => ls.map((x) => (x.id === id ? prox : x)));
                              setDesfazer({ tipo: "lead", id, antes: l, eventoId: e.id });
                              avisar(`${sdr.nome.split(" ")[0]} assumiu ${l.nome.split(" ")[0]}. Tem ${REGUA.foraDoHorario?.contatoMin ?? 2} min para chamar. Nada foi enviado.`);
                            } catch (err) {
                              avisar((err as Error).message, true);
                            }
                          }}
                        />
                        <TrocasSdr
                          leads={leads}
                          abrir={abrir}
                          podeManter={(id) => leads.find((l) => l.id === id)?.eventos.at(-1)?.tipo === "troca_sdr"}
                          manter={(id) => {
                            const l = leads.find((x) => x.id === id);
                            if (!l) return;
                            try {
                              const antes = desfazerTroca(l);
                              setDesfazer({ tipo: "leads", antes: leads });
                              setLeads((ls) => ls.map((x) => (x.id === id ? antes : x)));
                              setManterTroca((m) => new Set(m).add(id));
                              avisar(`${l.nome.split(" ")[0]} voltou para a SDR anterior e saiu da troca automática nesta sessão.`);
                            } catch (e) {
                              avisar((e as Error).message, true);
                            }
                          }}
                          redistribuir={() => {
                            const r = aplicarTrocas(leads, REGUA.agora, REGUA, manterTroca, true);
                            if (!r.trocas.length) return;
                            setDesfazer({ tipo: "leads", antes: leads });
                            setLeads(r.leads);
                            avisar(`${r.trocas.length} leads atrasados foram para a outra SDR. Nada foi enviado.`);
                          }}
                        />
                        <AgendaCalls
                          leads={leads}
                          scripts={scripts}
                          reagendar={(l, s) => agir(l.id, "agenda", payloadReagendar(s), "Call reagendada a pedido do lead.")}
                          cancelar={(l, callId) => setDialog({ tipo: "cancelar", lead: l.id, callId })}
                          criarScript={() => {
                            setAbaScripts("biblioteca");
                            setNovoScript({ base: { titulo: "Nutrição até a call", categoria: "nutricao", canal: "mensagem", etapas: ["agendado"] }, n: Date.now() });
                            irPara("scripts");
                          }}
                        />
                        <AgendaCloser leads={leads} />
                        <BaseParada
                          leads={leads}
                          avisar={avisar}
                          abrirComTexto={(id, texto) => {
                            setEntrada({ lead: id, texto });
                            abrir(id);
                          }}
                        />
                      </>
                    }
                  />
                )}
                {view === "scripts" && (
                  <TelaScripts
                    aba={abaScripts}
                    setAba={setAbaScripts}
                    scripts={scripts}
                    alterar={alterarScripts}
                    leads={leads}
                    perfil={perfil}
                    setPerfil={setPerfil}
                    avisar={avisar}
                    abrirId={abrirScript}
                    metricas={metricasScripts}
                    novoBase={novoScript}
                    objecoes={<BibliotecaObjecoes avisar={avisar} calls={callsBiblioteca} setCalls={setCallsBiblioteca} />}
                    provas={<ProvasSociais leads={leads} />}
                    playbook={
                      <Playbook
                        playbook={playbook}
                        alterar={(p, t) => {
                          setDesfazer({ tipo: "playbook", antes: playbook });
                          setPlaybook(p);
                          avisar(t);
                        }}
                        scripts={scripts}
                        perfil={perfil}
                        criarScript={(base) => {
                          setAbaScripts("biblioteca");
                          setNovoScript({ base, n: Date.now() });
                        }}
                        abrirScript={(id) => {
                          setAbaScripts("biblioteca");
                          setAbrirScript(`${id}#${Date.now()}`);
                        }}
                      />
                    }
                    cadencias={
                      <Cadencias
                        cadencias={cadencias}
                        alterar={alterarCadencias}
                        atualizar={setCadencias}
                        scripts={scripts}
                        perfil={perfil}
                        leads={leads}
                        listas={[...new Set(leads.map((l) => l.lista).filter((x): x is string => !!x))]}
                      />
                    }
                  />
                )}
                {view === "painel" && (
                  <Painel
                    leads={leads}
                    abrirLead={abrir}
                    filtros={filtros}
                    setFiltros={setFiltros}
                    scripts={scripts}
                    abrirScript={(id) => {
                      setAbaScripts("biblioteca");
                      setAbrirScript(`${id}#${Date.now()}`);
                      irPara("scripts");
                    }}
                    operacao={
                  <PainelReuniao
                    sdr={filtros.sdr}
                    leads={filtrar(leads, filtros)}
                    social={filtros.periodo === "30dias" && filtros.sdr === "todos" && filtros.origem === "todas" && filtros.funil === "todos" && !filtros.busca && (!filtros.etapa || filtros.etapa === "todas") ? { abordagens, scripts } : undefined}
                    scriptsIndicacao={new Set(scripts.filter((x) => x.categoria === "indicacao").map((x) => x.id))}
                    acoes={{
                      abrir,
                      registrarSinal: (id, callId) => setDialog({ tipo: "pagamento", lead: id, callId }),
                      naoFechou: (id) => setDialog({ tipo: "mover", lead: id, etapa: "perdido" }),
                      marcar: (id, callId, status) => setDialog({ tipo: "comparecimento", lead: id, callId, status }),
                      registrarRestante: (id, callId) => setDialog({ tipo: "pagamento", lead: id, callId, pagamento: "restante" }),
                      desistiu: (id) => setDialog({ tipo: "desistencia", lead: id }),
                      recuperacao: (id, resultado) => {
                        if (agir(id, "sinal", { acao: resultado }, resultado === "recuperou" ? "Sinal recuperado." : "Recuperação sem sucesso."))
                          avisar(resultado === "recuperou" ? "Sinal recuperado. O lead voltou para Vendido." : "Recuperação sem sucesso registrada.");
                      },
                    }}
                  />
                    }
                    aquisicao={<PainelAquisicao leads={filtrar(leads, filtros)} />}
                  />
                )}
              </div>
              <footer className="app-footer">
                Relógio da demonstração: {data(REGUA.agora, true)}. Critério de qualificação a
                definir. Dados e análises fictícios.
              </footer>
            </div>
          </>
        )}
      </main>
      {aparencia && (
        <Modal title="Seu espaço, do seu jeito" description="Ajuste o vidro e a luz para trabalhar com conforto." onClose={() => setAparencia(false)}>
          <div className="vd-appearance">
            <div className="visual-options" role="group" aria-label="Opção visual">
              <button className={visual === "verdelo" ? "selected" : ""} aria-pressed={visual === "verdelo"} onClick={() => setVisual("verdelo")}>
                <span className="visual-sample sample-verdelo" aria-hidden="true"><i /><i /><i /></span>
                <strong>Vidro original</strong><span>A leveza que você já conhece.</span>
              </button>
              <button className={visual === "esmeralda" ? "selected" : ""} aria-pressed={visual === "esmeralda"} onClick={() => setVisual("esmeralda")}>
                <span className="visual-sample sample-esmeralda" aria-hidden="true"><i /><i /><i /></span>
                <strong>Esmeralda</strong><span>Verde profundo. Mais contraste.</span>
              </button>
            </div>
            <div className="vd-theme-options" role="group" aria-label="Tema do sistema">
              <button className={theme === "dark" ? "selected" : ""} aria-pressed={theme === "dark"} onClick={() => setTheme("dark")}>
                <Moon size={22} /><strong>Vidro escuro</strong><span>Menta e luz suave</span>
              </button>
              <button className={theme === "light" ? "selected" : ""} aria-pressed={theme === "light"} onClick={() => setTheme("light")}>
                <Sun size={22} /><strong>Vidro claro</strong><span>Luz natural e contraste</span>
              </button>
            </div>
            <label className="vd-frost-label" htmlFor="vd-frost">Intensidade do vidro <output htmlFor="vd-frost">{vidro}%</output></label>
            <input id="vd-frost" type="range" min="0" max="100" step="5" value={vidro} onChange={(e) => setVidro(Number(e.target.value))} />
            <div className="vd-frost-scale"><span>Mais transparente</span><span>Mais opaco</span></div>
            <p className="muted">Tema e intensidade ficam salvos neste navegador. Cada arquivo abre na sua opção visual.</p>
            <div className="modal-actions">
              <button className="btn" onClick={() => { setVidro(50); setTheme("dark"); }}>Padrão Verdelo</button>
              <button className="btn primary" onClick={() => setAparencia(false)}>Pronto</button>
            </div>
          </div>
        </Modal>
      )}
      {editor && (
        <EditorFicha
          lead={lead}
          onClose={() => setEditor(false)}
          onSave={(changes) => {
            try {
              let next = lead;
              let ultimo = "";
              for (const [campo, valor] of Object.entries(changes)) {
                const e = evento(next, "edicao_sdr", { campo, valor }, "Correção da ficha pela SDR.");
                next = aplicarEvento(next, e);
                ultimo = e.id;
              }
              if (ultimo) setDesfazer({ tipo: "lead", id: lead.id, antes: lead, eventoId: ultimo });
              setLeads((ls) => ls.map((l) => (l.id === next.id ? next : l)));
              setEditor(false);
              setToastError(false);
              setToast(
                Object.keys(changes).length
                  ? "Ficha salva. A edição da SDR prevalece sobre a IA."
                  : "Nenhum campo foi alterado.",
              );
            } catch (e) {
              setToastError(true);
              setToast((e as Error).message);
            }
          }}
        />
      )}
      {dialog && (
        <AcaoModal
          key={dialog.tipo + dialog.lead}
          dialog={dialog}
          leads={leads}
          lead={leads.find((l) => l.id === dialog.lead)!}
          erro={actionError}
          mover={(etapa) => solicitarMovimento(leads.find((l) => l.id === dialog.lead)!, etapa)}
          onClose={() => setDialog(null)}
          executar={(tipo, p, texto) => {
            if (!agir(dialog.lead, tipo, p, texto)) return;
            // Reunião de 13/11: ligação que agendou já abre a agenda do CRM.
            setDialog(tipo === "ligacao" && p.resultado === "agendou" ? { tipo: "agenda", lead: dialog.lead } : null);
          }}
        />
      )}
      {regua && (
        <Modal
          title="Régua da operação"
          onClose={() => setRegua(false)}
          description="Valores de partida da demonstração. Critério de qualificação a definir."
        >
          <div className="notice">
            Arquivo editável: src/dados/regua.json. O relógio fica fixo para a demonstração ser
            reproduzível.
          </div>
          <table>
            <thead>
              <tr>
                <th>Indicador</th>
                <th>Verde</th>
                <th>Amarelo</th>
              </tr>
            </thead>
            <tbody>
              {[
                ["Resposta até 5 min", "≥ 80%", "60–79%"],
                [`Parados > ${REGUA.paradoHoras} h`, "0", "1–5"],
                ["Follow-up", "100%", "80–99%"],
                ["Lead → qualificado", "≥ 40%", "25–39%"],
                ["No-show", "< 10%", "10–20%"],
                ["Call → venda", "≥ 30%", "20–29%"],
                ["Perda com motivo", "100%", "90–99%"],
              ].map((row) => (
                <tr key={row[0]}>
                  {row.map((t) => (
                    <td key={t}>{t}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="live-note">
            Vermelho abaixo do amarelo, ou acima de 20% no no-show e de 5 leads parados. Confiança
            mínima: 70%. IA após 2 h sem conversa ou no fechamento às 18 h.
          </p>
          <table data-testid="regua-reuniao">
            <thead>
              <tr>
                <th>Regra da reunião de 13/11</th>
                <th>Valor</th>
              </tr>
            </thead>
            <tbody>
              {[
                ["Expediente das SDRs", `${REGUA.expediente?.inicio ?? 8}h às ${REGUA.expediente?.fim ?? 17}h, segunda a sexta`],
                ["Plantão fora do horário", `Assumir em ${REGUA.foraDoHorario?.assumirMin ?? 3} min e chamar em ${REGUA.foraDoHorario?.contatoMin ?? 2} min${REGUA.foraDoHorario?.sabado ? ", sábado incluído" : ""}`],
                ["Janela de silêncio", `${REGUA.janelaSilencio?.inicio ?? 21}h às ${REGUA.janelaSilencio?.fim ?? 8}h${REGUA.janelaSilencio?.domingo ? " e domingo" : ""}`],
                ["Parados", `Mais de ${REGUA.paradoHoras} h sem contato`],
                ["Sem chamar", `${REGUA.semContatoDias ?? 7} dias sem contato da SDR`],
                ["Troca de SDR", `${REGUA.troca?.followupsSemResposta ?? 8} follow-ups sem resposta ou ${REGUA.troca?.diasSemContato ?? 7} dias sem chamar`],
                ["Cadência padrão", REGUA.cadencia.map((d) => `D${d}`).join(", ")],
              ].map((row) => (
                <tr key={row[0]}>
                  <td>{row[0]}</td>
                  <td>{row[1]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Modal>
      )}
      {toast && (
        <div
          className={`toast ${toastError ? "toast-error" : ""} ${cheia ? "toast-top" : ""}`}
          role="status"
        >
          {toastError ? <AlertCircle /> : <Check />}
          <span>{toast}</span>
          {desfazer && !toastError && !toast.startsWith("Ação desfeita") && !toast.startsWith("Alterações") && (
            <button className="text-button toast-undo" onClick={desfazerUltima}>
              <Undo2 size={15} />
              Desfazer
            </button>
          )}
          <button className="text-button" onClick={() => setToast("")}>
            Fechar
          </button>
        </div>
      )}
    </div>
    </UiSession>
  );
}

function AcaoModal({
  dialog,
  leads,
  lead,
  onClose,
  executar,
  erro,
  mover,
}: {
  dialog: Dialogo;
  leads: Lead[];
  lead: Lead;
  onClose: () => void;
  erro: string;
  mover: (etapa: Etapa) => void;
  executar: (tipo: Evento["tipo"], payload: Record<string, any>, texto: string) => void;
}) {
  const [etapa, setEtapa] = useState<Etapa>(
      dialog.etapa || (lead.sugestao?.etapa as Etapa) || lead.etapa,
    ),
    [motivo, setMotivo] = useState(dialog.motivo || ""),
    [perda, setPerda] = useState(""),
    [retorno, setRetorno] = useState("2027-03-01T09:00"),
    [texto, setTexto] = useState(""),
    [inicio, setInicio] = useState(dialog.inicio || paraCampo(horariosLivres(leads, REGUA.agora, 1)[0]) || "2026-11-13T10:00"),
    [pai, setPai] = useState(lead.etapa === "no-show" ? lead.calls.at(-1)?.id || "" : ""),
    [decisor, setDecisor] = useState<RespostaDecisor | "">(""),
    [call, setCall] = useState(dialog.callId || lead.calls.at(-1)?.id || ""),
    [valor, setValor] = useState(""),
    [tipoPag, setTipoPag] = useState<"sinal" | "restante">(dialog.pagamento || "sinal"),
    [resultadoLig, setResultadoLig] = useState<ResultadoLigacao>("conversou"),
    [minutos, setMinutos] = useState("6");
  const atendida = atendeu(resultadoLig);
  const [localError, setLocalError] = useState("");
  const retomada =
    SAIDAS.some((s) => s.id === lead.etapa) ||
    ETAPAS.findIndex((s) => s.id === lead.etapa) > ETAPAS.findIndex((s) => s.id === "agendado");
  const titles = {
    mover: "Mover etapa pela SDR",
    recusar: "Recusar sugestão da IA",
    contato: dialog.dia ? `Registrar follow-up D${dialog.dia}` : "Registrar contato fictício",
    resumo: "Resumo falado da ligação",
    requalificar: "Registrar tentativa de requalificação",
    agenda: "Agendar ou reagendar call",
    pagamento: "Registrar sinal fictício",
    comparecimento: dialog.status === "realizada" ? "Confirmar call realizada" : "Confirmar no-show",
    ligacao: "Registrar ligação pelo WhatsApp",
    cancelar: "Cancelar call",
    desistencia: "Registrar desistência do sinal",
  };
  return (
    <Modal
      title={titles[dialog.tipo]}
      description={`${lead.nome}, atendido por ${EQUIPE.find((s) => s.id === lead.sdr_id)?.nome}. Só altera a demonstração local.`}
      onClose={onClose}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setLocalError("");
          if (dialog.tipo === "mover") {
            const plano = planejarMovimento(lead, etapa);
            if (plano.tipo === "bloqueado") {
              setLocalError(plano.mensagem);
              return;
            }
          }
          if (
            dialog.tipo === "mover" &&
            ["agendado", "call_feita", "no-show", "vendido"].includes(etapa)
          ) {
            mover(etapa);
            return;
          }
          if (dialog.tipo === "comparecimento")
            executar(
              "marcar_call",
              { call_id: dialog.callId, status: dialog.status },
              "Comparecimento confirmado pela SDR no kanban.",
            );
          else if (dialog.tipo === "mover")
            executar(
              "mover_sdr",
              {
                etapa,
                motivo,
                motivo_perda: etapa === "perdido" ? perda : undefined,
                data_retorno: etapa === "agora_nao" ? retorno + ":00-03:00" : undefined,
              },
              motivo,
            );
          else if (dialog.tipo === "recusar") executar("rejeitar_sugestao", { motivo }, motivo);
          else if (dialog.tipo === "agenda") {
            // Reunião de 13/11: a agenda do CRM é a principal e não deixa marcar em cima de outra call.
            const v = validarAgendamento(leads, new Date(inicio + ":00-03:00").toISOString(), closerDe(), REGUA, pai ? [pai] : []);
            if (!v.ok) {
              setLocalError(`${v.motivo} Livres: ${v.livres.map(textoHorario).join("; ")}.`);
              return;
            }
            // Reunião de 13/11: a SDR responde se quem decide vai estar na call.
            if (!decisor) {
              setLocalError("Responda se quem decide vai estar na call.");
              return;
            }
            executar(
              "agenda",
              {
                call_id: "demo-call-" + crypto.randomUUID(),
                inicio: inicio + ":00-03:00",
                call_pai: pai || undefined,
                decisor_confirmado: RESPOSTAS_DECISOR.find((r) => r.id === decisor)!.confirmado,
                decisor,
                motivo: retomada ? motivo : "Agendamento combinado pela SDR.",
                retomada_manual: retomada,
              },
              pai ? "Call reagendada pela SDR." : "Call criada pela SDR.",
            );
          }
          else if (dialog.tipo === "cancelar")
            executar("marcar_call", { call_id: dialog.callId, status: "cancelada", motivo }, `Call cancelada: ${motivo}`);
          else if (dialog.tipo === "desistencia")
            executar("sinal", { acao: "desistiu", motivo, motivo_perda: perda || "outro" }, `Desistiu do sinal: ${motivo}`);
          else if (dialog.tipo === "pagamento")
            executar(
              "pagamento",
              {
                call_id: call,
                valor: Number(valor),
                pagamento_id: "demo-pay-" + crypto.randomUUID(),
                tipo: tipoPag,
              },
              tipoPag === "restante" ? "Restante fictício pago: venda fechada." : "Sinal fictício registrado e vinculado à call.",
            );
          else if (dialog.tipo === "ligacao")
            executar(
              "ligacao",
              {
                atendida,
                duracao: atendida ? Math.round(Number(minutos) * 60) : 0,
                resultado: resultadoLig,
                ...(dialog.dia !== undefined ? { followup_dia: dialog.dia } : {}),
                ...(dialog.fila ? { fila: true } : {}),
              },
              texto.trim() || `Ligação: ${nomeResultadoLigacao(resultadoLig).toLowerCase()}.`,
            );
          else
            executar(
              dialog.tipo === "contato"
                ? "mensagem"
                : dialog.tipo === "resumo"
                  ? "resumo_ligacao"
                  : "requalificacao",
              dialog.dia ? { followup_dia: dialog.dia } : {},
              texto,
            );
        }}
      >
        <div className="form-grid">
          {dialog.etapa && (
            <div className="move-preview full">
              <Pill>{nomeEtapa(lead.etapa)}</Pill>
              <ArrowRight size={16} />
              <Pill tone="green">{nomeEtapa(dialog.etapa)}</Pill>
            </div>
          )}
          {dialog.tipo === "comparecimento" && (
            <div className="full notice">
              Call de {data(lead.calls.find((c) => c.id === dialog.callId)?.inicio || null)}. A
              confirmação atualiza o comparecimento, o histórico e o painel.
            </div>
          )}
          {dialog.tipo === "ligacao" && (
            <>
              <fieldset className="full seg-field rn-resultado-lig" data-testid="resultado-ligacao">
                <legend>Resultado</legend>
                {RESULTADOS_LIGACAO.map((r) => (
                  <label key={r.id} className={resultadoLig === r.id ? "on" : ""}>
                    <input
                      type="radio"
                      name="resultado-ligacao"
                      value={r.id}
                      checked={resultadoLig === r.id}
                      onChange={() => setResultadoLig(r.id)}
                    />
                    {r.nome}
                  </label>
                ))}
              </fieldset>
              {resultadoLig === "agendou" && (
                <p className="rn-nota full">Depois de salvar, a agenda abre para marcar a call no horário combinado.</p>
              )}
              {atendida && (
                <label>
                  Duração em minutos
                  <input
                    type="number"
                    min="1"
                    max="120"
                    required
                    value={minutos}
                    onChange={(e) => setMinutos(e.target.value)}
                  />
                </label>
              )}
              <label className="full">
                Anotação (opcional)
                <textarea
                  value={texto}
                  onChange={(e) => setTexto(e.target.value)}
                  placeholder="O que ficou combinado? Para detalhar, grave um resumo falado depois."
                />
              </label>
            </>
          )}
          {dialog.tipo === "mover" && (
            <>
              <label className="full">
                Etapa
                <select value={etapa} onChange={(e) => setEtapa(e.target.value as Etapa)}>
                  {[...ETAPAS, ...SAIDAS].map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.nome}
                    </option>
                  ))}
                </select>
              </label>
              {etapa === "perdido" && (
                <label>
                  Motivo de perda
                  <select required value={perda} onChange={(e) => setPerda(e.target.value)}>
                    <option value="" disabled>
                      Selecione o motivo
                    </option>
                    {MOTIVOS.map((m) => (
                      <option key={m}>{m}</option>
                    ))}
                  </select>
                </label>
              )}
              {etapa === "agora_nao" && (
                <label>
                  Data para retomar
                  <input
                    required
                    type="datetime-local"
                    value={retorno}
                    onChange={(e) => setRetorno(e.target.value)}
                  />
                </label>
              )}
            </>
          )}
          {["mover", "recusar"].includes(dialog.tipo) && (
            <label className="full">
              Motivo da SDR
              <textarea
                required={
                  dialog.tipo === "recusar" ||
                  !["agendado", "call_feita", "no-show", "vendido"].includes(etapa)
                }
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                placeholder="O que foi combinado com o lead?"
              />
            </label>
          )}
          {["contato", "resumo", "requalificar"].includes(dialog.tipo) && (
            <label className="full">
              {dialog.tipo === "resumo" ? "Transcrição do resumo (simulada)" : "Texto do registro"}
              <textarea
                required
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                placeholder={
                  dialog.tipo === "requalificar"
                    ? "Como explorou a dor, a urgência e a possibilidade de investir?"
                    : dialog.tipo === "resumo"
                      ? "Ex.: falou que quer sair de dois plantões até março e que decide com a esposa."
                      : "Escreva apenas informações fictícias."
                }
              />
            </label>
          )}
          {dialog.tipo === "agenda" && (
            <>
              {retomada && (
                <label className="full">
                  Motivo da retomada
                  <textarea
                    required
                    value={motivo}
                    onChange={(e) => setMotivo(e.target.value)}
                    placeholder="O que o lead combinou para retomar a conversa?"
                  />
                </label>
              )}
              <label>
                Horário da call
                <input
                  required
                  type="datetime-local"
                  value={inicio}
                  onChange={(e) => setInicio(e.target.value)}
                />
              </label>
              <div className="full rn-livres" data-testid="horarios-livres">
                <span>Livres na agenda do {closerDe().nome}:</span>
                {horariosLivres(leads, REGUA.agora, 4, closerDe(), REGUA, pai ? [pai] : []).map((h) => (
                  <button type="button" key={h} className={`btn subtle ${paraCampo(h) === inicio ? "on" : ""}`} onClick={() => setInicio(paraCampo(h))}>
                    {textoHorario(h)}
                  </button>
                ))}
              </div>
              <label>
                Call original
                <select value={pai} onChange={(e) => setPai(e.target.value)}>
                  <option value="">Novo agendamento</option>
                  {lead.calls.map((c) => (
                    <option key={c.id} value={c.id}>
                      {data(c.inicio)}, {c.status}
                    </option>
                  ))}
                </select>
              </label>
              <fieldset className="full seg-field" data-testid="decisor-agenda">
                <legend>Quem decide vai estar na call?</legend>
                {RESPOSTAS_DECISOR.map((r) => (
                  <label key={r.id} className={decisor === r.id ? "on" : ""}>
                    <input
                      type="radio"
                      name="decisor"
                      value={r.id}
                      checked={decisor === r.id}
                      onChange={() => {
                        setDecisor(r.id);
                        if (localError.startsWith("Responda")) setLocalError("");
                      }}
                    />
                    {r.nome}
                  </label>
                ))}
              </fieldset>
              {decisor === "pendente" && (
                <p className="rn-nota full">A call fica marcada, e a confirmação de quem decide entra como próximo passo.</p>
              )}
            </>
          )}
          {dialog.tipo === "cancelar" && (
            <label className="full">
              Motivo do cancelamento
              <textarea required value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Por que a call foi cancelada?" />
            </label>
          )}
          {dialog.tipo === "desistencia" && (
            <>
              <label className="full">
                Motivo da desistência
                <textarea required value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="O que o lead disse?" />
              </label>
              <label>
                Motivo de perda
                <select value={perda} onChange={(e) => setPerda(e.target.value)} required>
                  <option value="">Escolha</option>
                  {MOTIVOS.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </label>
            </>
          )}
          {dialog.tipo === "pagamento" && (
            <>
              <label>
                Tipo
                <select value={tipoPag} onChange={(e) => setTipoPag(e.target.value as "sinal" | "restante")} data-testid="tipo-pagamento">
                  <option value="sinal">Sinal</option>
                  <option value="restante">Restante (fecha a venda)</option>
                </select>
              </label>
              <label>
                Call vinculada
                <select value={call} onChange={(e) => setCall(e.target.value)}>
                  {lead.calls.map((c) => (
                    <option key={c.id} value={c.id}>
                      {data(c.inicio)}, {c.status}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Valor fictício (R$)
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  placeholder="Informe o valor recebido"
                  value={valor}
                  onChange={(e) => setValor(e.target.value)}
                />
              </label>
            </>
          )}
        </div>
        {(localError || erro) && (
          <p className="form-error" role="alert">
            <AlertCircle size={17} />
            {localError || erro}
          </p>
        )}
        {["resumo", "ligacao"].includes(dialog.tipo) && (
          <p className="live-note">
            A demonstração representa a ligação e a transcrição com texto. Não acessa microfone,
            telefone nem serviço de voz.
          </p>
        )}
        <div className="dialog-actions">
          <button type="button" className="btn" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn primary" type="submit">
            Salvar registro
          </button>
        </div>
      </form>
    </Modal>
  );
}
