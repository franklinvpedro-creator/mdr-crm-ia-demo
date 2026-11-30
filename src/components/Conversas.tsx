import { useUiState } from "./UiSession";
/**
 * Tela Conversas: WhatsApp + CRM. A SDR nunca sai da conversa; o CRM vem até ela.
 * Lista com prioridade e cronômetro de espera, conversa com eventos do CRM e
 * evidências, copiloto com próximo passo, BANT, checklist e call.
 * Autor: Pedro.
 */
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  AlertCircle,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpDown,
  Ban,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  Check,
  CheckCheck,
  ChevronRight,
  CircleDashed,
  CircleDollarSign,
  Clock3,
  MoonStar,
  HeartHandshake,
  CircleHelp,
  Shuffle,
  Instagram,
  PhoneOff,
  Command,
  Eye,
  EyeOff,
  Flame,
  FileText,
  Image,
  Keyboard,
  Link2,
  ListChecks,
  Mic,
  MoreVertical,
  Pause,
  PanelRightClose,
  PanelRightOpen,
  Pencil,
  Phone,
  PhoneCall,
  PhoneMissed,
  Play,
  Plus,
  RotateCcw,
  ScrollText,
  Search,
  SendHorizontal,
  Smile,
  Sparkles,
  StickyNote,
  Target,
  Undo2,
  UserRound,
  X,
} from "lucide-react";
import type { Etapa, Evento, Lead } from "../modelo";
import { EQUIPE, REGUA, nomeEtapa } from "../config";
import { fatosEfetivos, ms } from "../regras/motor";
import { followups } from "../regras/metricas";
import * as I from "../regras/inbox";
import { BANT } from "./Ficha";
import type { Acoes } from "./Kanban";
import { useReducedMotion } from "./useReducedMotion";
import { diaHora, payloadReagendar, sugerirReagendar } from "../regras/agenda";
import * as S from "../regras/scripts";
import type { Script } from "../regras/scripts";
import { scriptDaEtapaCadencia } from "../regras/cadencias";
import { horarioDeResposta, sinaisQuente } from "../regras/prospeccao";
import { aderenciaConversa, usoDaMensagem, ROTULO_ADERENCIA } from "../regras/uso";
import { checklistCall, etapaNoPlaybook, type Playbook } from "../regras/playbook";
import { tipoPagamento } from "../regras/sinal";
import { nomeResultadoLigacao } from "../regras/ligacoes";
import { incoerencias } from "../regras/qualificacao";
import { sinaisInstagram } from "../regras/quentes-insta";
import { NOME_TIPO_PROVA, provaSugerida, textoProva } from "../regras/provas";
import { ORIGENS_V2, REVISAR } from "../regras/origem";

/** Script inserido no campo: guarda a versão e o texto para saber se a SDR editou. */
type UsoScript = { script_id: string; versao: number; titulo: string; inserido: string };

/** Seleciona a primeira {{variavel}} ainda sem dado, para a SDR digitar por cima. */
const selecionarVariavel = (el: HTMLTextAreaElement | null) => {
  if (!el) return;
  el.focus();
  const m = el.value.match(/\{\{[^{}]+\}\}/);
  if (m && m.index !== undefined) el.setSelectionRange(m.index, m.index + m[0].length);
  else el.setSelectionRange(el.value.length, el.value.length);
};

/** Busca rápida de scripts aprovados, acima do campo de mensagem. */
function ScriptPicker({
  opcoes,
  usar,
  fechar,
}: {
  opcoes: S.OpcaoScript[];
  usar: (s: Script) => void;
  fechar: () => void;
}) {
  const [q, setQ] = useState("");
  const [i, setI] = useState(0);
  const norm = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const lista = opcoes
    .filter((o) => o.script.canal !== "ligacao")
    .filter((o) => !q || norm(`${o.script.titulo} ${o.script.corpo} ${S.nomeCategoria(o.script.categoria)}`).includes(norm(q)));
  useEffect(() => setI(0), [q]);
  const destaque = lista.filter((o) => o.motivo);
  const resto = lista.filter((o) => !o.motivo);
  const ordem = [...destaque, ...resto];
  const item = (o: S.OpcaoScript) => {
    const k = ordem.indexOf(o);
    return (
      <li key={o.script.id} role="option" aria-selected={k === i}>
        <button className={k === i ? "on" : ""} onMouseEnter={() => setI(k)} onClick={() => usar(o.script)} data-testid={`usar-script-${o.script.id}`}>
          <b>{o.script.titulo}</b>
          <span className="sp-m">{o.motivo || S.nomeCategoria(o.script.categoria)}</span>
          <span className="sp-p">{o.script.corpo}</span>
        </button>
      </li>
    );
  };
  return (
    <div className="sp-pop" role="dialog" aria-label="Scripts aprovados">
      <div className="sp-in">
        <ScrollText size={16} />
        <input
          autoFocus
          aria-label="Buscar script"
          placeholder="Buscar script aprovado"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setI((x) => Math.min(x + 1, ordem.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setI((x) => Math.max(x - 1, 0));
            } else if (e.key === "Enter") {
              e.preventDefault();
              if (ordem[i]) usar(ordem[i].script);
            } else if (e.key === "Escape") {
              e.preventDefault();
              e.stopPropagation();
              fechar();
            }
          }}
        />
        <Kbd>Esc</Kbd>
      </div>
      <ul className="sp-list" role="listbox">
        {destaque.length > 0 && <li className="sp-h">Para este momento</li>}
        {destaque.map(item)}
        {resto.length > 0 && <li className="sp-h">Outros aprovados</li>}
        {resto.map(item)}
        {!ordem.length && <li className="sp-empty">Nenhum script aprovado encontrado.</li>}
      </ul>
      <p className="sp-foot">Só scripts aprovados pelo gestor. As variáveis se preenchem com a ficha.</p>
    </div>
  );
}

export type Dialogos =
  | "agenda"
  | "contato"
  | "resumo"
  | "requalificar"
  | "mover"
  | "pagamento"
  | "ligacao";
export type AcoesConversa = Acoes & {
  agir: (
    id: string,
    tipo: Evento["tipo"],
    payload?: Record<string, any>,
    texto?: string,
  ) => boolean;
  dialogo: (tipo: Dialogos, id: string, extra?: { inicio?: string; motivo?: string; dia?: number }) => void;
  editar: (id: string) => void;
  desfazer: () => void;
  podeDesfazer: (eventoId: string) => boolean;
  navegar: (view: "mdros" | "kanban" | "painel" | "conversas") => void;
  alternarTema: () => void;
  reiniciar: () => void;
  tema: "light" | "dark";
};

const sdrNome = (id: string) => EQUIPE.find((s) => s.id === id)?.nome || "SDR";
/** Abre a agenda já com o dia que o lead pediu, quando ele pediu. */
const abrirAgenda = (acoes: AcoesConversa, l: Lead) => {
  const u = I.lerUltima(l);
  acoes.dialogo(
    "agenda",
    l.id,
    u.dia
      ? { inicio: I.proximaData(u.dia, u.horario, REGUA.agora), motivo: `${l.nome.split(" ")[0]} pediu ${u.dia}.` }
      : undefined,
  );
};
/** "qui, 13/11 às 10:00" no fuso da operação. */
const dataCall = (iso: string) => {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("pt-BR", {
      timeZone: "America/Fortaleza",
      weekday: "short",
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    })
      .formatToParts(new Date(iso))
      .map((x) => [x.type, x.value]),
  );
  return `${String(p.weekday).replace(".", "")}, ${p.day}/${p.month} às ${p.hour}:${p.minute}`;
};
const primeiroNome = (n: string) => n.split(" ")[0];

/* ================================================================== */
/*  Peças pequenas                                                     */
/* ================================================================== */

function Avatar({ l, size = "md" }: { l: Lead; size?: "md" | "sm" | "lg" }) {
  return (
    <span
      className={`cv-av cv-av-${size}`}
      style={{ ["--ring" as string]: I.corEtapa(l.etapa) }}
      aria-hidden="true"
    >
      {I.iniciais(l.nome)}
    </span>
  );
}

export function EtapaTag({ etapa, testid }: { etapa: Etapa; testid?: string }) {
  return (
    <span
      className="cv-st"
      data-testid={testid}
      style={{ ["--c" as string]: I.corEtapa(etapa) }}
    >
      {nomeEtapa(etapa)}
    </span>
  );
}

function Espera({ min, longo = false }: { min: number; longo?: boolean }) {
  const nivel = I.nivelEspera(min);
  return (
    <span
      className={`cv-sla ${nivel} ${longo ? "big" : ""}`}
      title={`Mensagem do lead sem resposta há ${I.duracao(min)}`}
    >
      <Clock3 />
      {longo ? `${I.duracao(min)} sem resposta` : I.duracao(min)}
    </span>
  );
}

function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="cv-kbd">{children}</kbd>;
}

/** Fecha menus ao clicar fora ou apertar Esc. */
function useFechar(aberto: boolean, fechar: () => void, ref: RefObject<HTMLElement>) {
  useEffect(() => {
    if (!aberto) return;
    const clique = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) fechar();
    };
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && fechar();
    document.addEventListener("mousedown", clique);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("mousedown", clique);
      document.removeEventListener("keydown", tecla);
    };
  }, [aberto, fechar, ref]);
}

/* ================================================================== */
/*  Lista de conversas                                                 */
/* ================================================================== */

function Linha({
  l,
  ativo,
  onClick,
  agora,
}: {
  l: Lead;
  ativo: boolean;
  onClick: () => void;
  agora: string;
}) {
  const p = I.previa(l);
  const min = I.espera(l, agora);
  const n = I.naoLidas(l);
  const ctx = I.contexto(l, agora);
  const sug = l.sugestao || l.revisao;
  const insta = sinaisInstagram(l, undefined, agora);
  const icone =
    p.tipo === "audio" ? (
      <Mic />
    ) : p.tipo === "ligacao" ? (
      <Phone />
    ) : p.tipo === "ligacao_perdida" ? (
      <PhoneMissed className="miss" />
    ) : p.tipo === "nota" ? (
      <StickyNote />
    ) : null;
  return (
    <button
      className={`cv-row ${ativo ? "on" : ""}`}
      onClick={onClick}
      aria-current={ativo ? "true" : undefined}
      data-testid={`conversa-${l.id}`}
    >
      <Avatar l={l} />
      <span className="cv-rb">
        <span className="cv-r1">
          <b>{l.nome}</b>
          <time className={n ? "new" : ""}>{I.quando(p.em, agora)}</time>
        </span>
        <span className="cv-r2">
          <span className="cv-prev">
            {p.minha && <CheckCheck className="tk" />}
            {icone}
            <span>{p.texto}</span>
          </span>
          {n > 0 && <span className="cv-un">{n > 9 ? "9+" : n}</span>}
        </span>
        <span className="cv-r3">
          <EtapaTag etapa={l.etapa} />
          {min !== null ? (
            <Espera min={min} />
          ) : ctx ? (
            <span className={`cv-ctx ${ctx.tom}`}>{ctx.texto}</span>
          ) : null}
          {sug && (
            <span className="cv-aib" title="Sugestão da IA aguardando a SDR">
              <Sparkles />
              {nomeEtapa(sug.etapa as Etapa)}
            </span>
          )}
          {insta.length > 0 && (
            // Reunião de 13/11: lead engajado no Instagram aparece na própria lista.
            <span className="cv-ig" title={`No Instagram: ${insta.map((x) => x.motivo).join(", ")}`} data-testid={`instagram-${l.id}`}>
              <Instagram />
              Instagram
            </span>
          )}
        </span>
      </span>
    </button>
  );
}

/* ================================================================== */
/*  Conversa (centro)                                                  */
/* ================================================================== */

const CRM_TIPOS = [
  "entrada",
  "bant",
  "analise",
  "aceitar_sugestao",
  "rejeitar_sugestao",
  "mover_sdr",
  "agenda",
  "marcar_call",
  "pagamento",
  "cadencia",
  "opt_out",
  "edicao_sdr",
  "requalificacao",
  "troca_sdr",
  "plantao",
  "sinal",
  "indicacao",
];

function Onda({ tocando }: { tocando: boolean }) {
  const barras = useMemo(
    () => Array.from({ length: 30 }, (_, i) => 6 + ((i * 37) % 19)),
    [],
  );
  return (
    <span className={`cv-wave ${tocando ? "playing" : ""}`} aria-hidden="true">
      {barras.map((h, i) => (
        <i key={i} style={{ height: h }} />
      ))}
    </span>
  );
}

function BolhaAudio({ e }: { e: Evento }) {
  const [tocando, setTocando] = useState(false);
  const [aberta, setAberta] = useState(true);
  useEffect(() => {
    if (!tocando) return;
    const t = setTimeout(() => setTocando(false), 2600);
    return () => clearTimeout(t);
  }, [tocando]);
  return (
    <>
      <span className="cv-audio">
        <button
          className="cv-play"
          aria-label={tocando ? "Pausar áudio simulado" : "Tocar áudio simulado"}
          onClick={() => setTocando(!tocando)}
        >
          {tocando ? <Pause /> : <Play />}
        </button>
        <Onda tocando={tocando} />
        <span className="cv-dur">{I.segundos(e.duracao || 0)}</span>
      </span>
      <button className="cv-trans-toggle" onClick={() => setAberta(!aberta)}>
        {aberta ? "Esconder transcrição" : "Ver transcrição"}
      </button>
      {aberta && (
        <span className="cv-trans">
          <em>
            {e.tipo === "resumo_ligacao" ? "Resumo falado" : "Transcrição"}
            {e.transcricao_duvidosa && ", com trechos para conferir"}
          </em>
          {e.texto}
        </span>
      )}
    </>
  );
}

function rotuloSistema(e: Evento, l: Lead): { icone: ReactNode; texto: ReactNode; tom?: string } {
  const mov = l.historico.find((h) => h.evento_id === e.id);
  const movTxt = mov ? (
    <>
      {mov.de ? `${nomeEtapa(mov.de)} → ` : ""}
      <b>{nomeEtapa(mov.para)}</b>
    </>
  ) : null;
  const por = primeiroNome(e.autor.nome);
  switch (e.tipo) {
    case "entrada":
      return { icone: <UserRound />, texto: <>Lead entrou. Origem: {l.origem}</> };
    case "bant":
      return {
        icone: <FileText />,
        texto: (
          <>
            Formulário BANT preenchido
            {l.formulario && `: ${l.formulario.faturamento}, ${l.formulario.prazo.toLowerCase()}`}
            {movTxt && <>. {movTxt}</>}
          </>
        ),
      };
    case "analise":
      return {
        icone: <Sparkles />,
        tom: "ia",
        texto: <>IA leu a conversa e preencheu a ficha</>,
      };
    case "aceitar_sugestao":
      return {
        icone: <Sparkles />,
        tom: "ia",
        texto: (
          <>
            {movTxt || "Sugestão aceita"}. Sugerido pela IA, aceito por {por}
          </>
        ),
      };
    case "rejeitar_sugestao":
      return { icone: <X />, texto: <>Sugestão da IA recusada por {por}</> };
    case "mover_sdr":
      return {
        icone: <ArrowRight />,
        texto: (
          <>
            {movTxt}, por {por}
          </>
        ),
      };
    case "agenda": {
      const c = l.calls.find((x) => x.id === e.payload?.call_id);
      return {
        icone: <CalendarCheck />,
        tom: "ok",
        texto: (
          <>
            Call {c?.call_pai ? "reagendada" : "agendada"}
            {c && ` para ${dataCall(c.inicio)}`}
            {c && !c.decisor_confirmado && ". Decisor não confirmado"}
          </>
        ),
      };
    }
    case "marcar_call":
      return {
        icone: e.payload?.status === "realizada" ? <Check /> : <AlertCircle />,
        tom: e.payload?.status === "realizada" ? "ok" : "alerta",
        texto:
          e.payload?.status === "realizada" ? (
            <>Call realizada, marcada por {por}</>
          ) : (
            <>No-show, marcado por {por}</>
          ),
      };
    case "pagamento":
      return {
        icone: <Check />,
        tom: "ok",
        texto: (() => {
          // Reunião de 13/11: sinal, restante ou venda integral (base antiga: acima de R$ 10 mil é venda).
          const t = tipoPagamento({ id: "", call_id: "", em: e.em, valor: Number(e.payload?.valor || 0), tipo: e.payload?.tipo });
          return (
            <>
              {t === "sinal" ? "Sinal" : t === "restante" ? "Restante" : "Venda"} de{" "}
              {Number(e.payload?.valor || 0).toLocaleString("pt-BR", {
                style: "currency",
                currency: "BRL",
                maximumFractionDigits: 0,
              })}{" "}
              {t === "venda" ? "registrada" : "registrado"}
              {movTxt && <>. {movTxt}</>}
            </>
          );
        })(),
      };
    case "cadencia":
      return {
        icone: <CircleDashed />,
        texto: (
          <>
            {e.texto.replace(/\.$/, "")}
            {movTxt && <>. {movTxt}</>}
          </>
        ),
      };
    case "opt_out":
      return { icone: <Ban />, tom: "alerta", texto: <>Lead pediu para parar. Contato bloqueado</> };
    case "edicao_sdr":
      return { icone: <Pencil />, texto: <>Ficha editada por {por}</> };
    case "requalificacao":
      return { icone: <RotateCcw />, texto: <>Requalificação registrada por {por}</> };
    case "sinal":
      return { icone: <CircleDollarSign />, tom: e.payload?.acao === "desistiu" ? "alerta" : "ok", texto: <>{e.texto.replace(/\.$/, "")}</> };
    case "plantao":
      return { icone: <MoonStar />, texto: <>{e.texto.replace(/\.$/, "")}</> };
    case "indicacao":
      return { icone: <HeartHandshake />, tom: "ok", texto: <>Pedido de indicação registrado por {por}</> };
    case "troca_sdr":
      return { icone: <ArrowLeftRight />, tom: e.payload?.banco ? "alerta" : undefined, texto: <>{e.texto.replace(/\.$/, "")}</> };
    default:
      return { icone: <CircleDashed />, texto: e.texto };
  }
}

type ChatProps = {
  lead: Lead;
  /** Todos os leads, para a agenda do CRM checar conflito (reunião de 13/11). */
  todos?: Lead[];
  agora: string;
  acoes?: AcoesConversa;
  destaque: string | null;
  eventosCrm: boolean;
  setEventosCrm?: (v: boolean) => void;
  rascunho?: string;
  setRascunho?: (v: string) => void;
  campoRef?: RefObject<HTMLTextAreaElement>;
  copiloto: boolean;
  setCopiloto: (v: boolean) => void;
  verEvidencia: (eventoId: string, chave: string) => void;
  scripts?: Script[];
  picker?: boolean;
  setPicker?: (v: boolean) => void;
  uso?: UsoScript | null;
  limparUso?: () => void;
  usarScript?: (s: Script) => void;
};

function Chat({
  lead,
  todos,
  agora,
  acoes,
  destaque,
  eventosCrm,
  setEventosCrm,
  rascunho = "",
  setRascunho,
  campoRef,
  copiloto,
  setCopiloto,
  verEvidencia,
  scripts = [],
  picker = false,
  setPicker,
  uso = null,
  limparUso,
  usarScript,
}: ChatProps) {
  const reduzido = useReducedMotion();
  const stream = useRef<HTMLDivElement>(null);
  const [menu, setMenu] = useState<"mais" | "anexo" | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const anexoRef = useRef<HTMLDivElement>(null);
  useFechar(menu === "mais", () => setMenu(null), menuRef);
  useFechar(menu === "anexo", () => setMenu(null), anexoRef);
  const operacao = !!acoes;
  const min = I.espera(lead, agora);
  const fila = I.aguardando(lead);
  const ev = useMemo(() => I.evidencias(lead), [lead]);
  const passos = I.trilha(lead);
  const iProximo = passos.findIndex((p) => p.estado === "futuro");
  const saida = I.SAIDAS_ETAPAS.includes(lead.etapa);
  const sugestoes = operacao ? I.respostas(lead, agora) : [];
  // Lead avisou que não vai poder: reagendar em 1 clique (automações, fase 5).
  const reagendar = operacao ? sugerirReagendar(lead, agora, todos) : null;
  const call = I.callParaMarcar(lead, agora);

  // Ao trocar de conversa, vai direto ao fim. Evento novo desce suave.
  const ultimoLead = useRef("");
  useEffect(() => {
    const el = stream.current;
    if (!el) return;
    const troca = ultimoLead.current !== lead.id;
    ultimoLead.current = lead.id;
    const ir = () =>
      el.scrollTo({ top: el.scrollHeight, behavior: troca || reduzido ? "auto" : "smooth" });
    ir();
    const raf = requestAnimationFrame(ir);
    document.fonts?.ready.then(() => troca && ir());
    return () => cancelAnimationFrame(raf);
  }, [lead.id, lead.eventos.length, reduzido, eventosCrm]);
  // Rola até a evidência destacada.
  useEffect(() => {
    if (!destaque) return;
    const alvo = stream.current?.querySelector<HTMLElement>(`[data-ev="${destaque}"]`);
    alvo?.scrollIntoView({ block: "center", behavior: reduzido ? "auto" : "smooth" });
  }, [destaque, reduzido]);

  const itens: ReactNode[] = [];
  let dia = "";
  const primeiroPendente = fila[0]?.id;
  lead.eventos.forEach((e, i) => {
    const conversa = ["mensagem", "audio", "ligacao", "resumo_ligacao"].includes(e.tipo);
    if (!conversa && (!eventosCrm || !CRM_TIPOS.includes(e.tipo))) return;
    const d = I.rotuloDia(e.em, agora);
    if (d !== dia) {
      dia = d;
      itens.push(
        <div className="cv-date" key={"d" + e.id}>
          {d}
        </div>,
      );
    }
    if (e.id === primeiroPendente)
      itens.push(
        <div className="cv-unsep" key={"u" + e.id}>
          <span>
            {fila.length === 1 ? "1 mensagem sem resposta" : `${fila.length} mensagens sem resposta`}
          </span>
        </div>,
      );
    if (e.tipo === "ligacao") {
      itens.push(
        <div className={`cv-sys call ${e.atendida ? "" : "miss"}`} key={e.id} data-ev={e.id}>
          {e.atendida ? <PhoneCall /> : <PhoneMissed />}
          {e.atendida ? (
            <>
              Ligação atendida, <b>{I.segundos(e.duracao || 0)}</b>
              {e.payload?.resultado && e.payload.resultado !== "conversou" && <>: {nomeResultadoLigacao(e.payload.resultado).toLowerCase()}</>}
            </>
          ) : (
            <>{e.payload?.resultado === "caixa_postal" ? "Ligação caiu na caixa postal" : "Ligação não atendida"}</>
          )}
          <span className="cv-sys-t">{I.hora(e.em)}</span>
        </div>,
      );
      return;
    }
    if (!conversa) {
      const r = rotuloSistema(e, lead);
      const desfaz = operacao && acoes!.podeDesfazer(e.id);
      itens.push(
        <div className={`cv-sys ${r.tom || ""}`} key={e.id} data-ev={e.id}>
          {r.icone}
          <span>{r.texto}</span>
          <span className="cv-sys-t">{I.hora(e.em)}</span>
          {desfaz && (
            <button className="cv-link" onClick={acoes!.desfazer}>
              <Undo2 /> Desfazer
            </button>
          )}
        </div>,
      );
      return;
    }
    const sdr = e.autor.papel === "sdr";
    const anterior = lead.eventos
      .slice(0, i)
      .reverse()
      .find((x) => ["mensagem", "audio", "resumo_ligacao"].includes(x.tipo));
    const continua =
      anterior &&
      anterior.autor.papel === e.autor.papel &&
      I.mesmoDia(anterior.em, e.em) &&
      ms(e.em) - ms(anterior.em) < 20 * 60000;
    const evid = ev.get(e.id) || [];
    const nota = e.tipo === "resumo_ligacao";
    itens.push(
      <div
        key={e.id}
        data-ev={e.id}
        className={`cv-msg ${sdr ? "out" : "in"} ${continua ? "cont" : ""} ${nota ? "nota" : ""} ${destaque === e.id ? "focus" : ""}`}
      >
        {nota ? (
          <span className="cv-who">Nota interna de {primeiroNome(e.autor.nome)}. O lead não vê.</span>
        ) : (
          !continua &&
          sdr &&
          e.autor.id !== lead.sdr_id && <span className="cv-who">{primeiroNome(e.autor.nome)}</span>
        )}
        {e.tipo === "audio" || (nota && !!e.duracao) ? (
          <BolhaAudio e={e} />
        ) : nota ? (
          <span className="cv-trans first">
            <em>Resumo falado</em>
            {e.texto}
          </span>
        ) : (
          <span className="cv-txt">{e.texto}</span>
        )}
        {evid.length > 0 && (
          <span className="cv-evs">
            {evid.map((x) => (
              <button
                key={x.chave}
                className="cv-ev"
                onClick={() => verEvidencia(e.id, x.chave)}
                title="Este trecho prova o fato na ficha"
              >
                <Sparkles />
                {x.rotulo}
              </button>
            ))}
          </span>
        )}
        {sdr && !nota && usoDaMensagem(e) && (
          <span className="cv-evs">
            {(() => {
              const u = usoDaMensagem(e)!;
              const s = scripts.find((x) => x.id === u.script_id);
              return (
                <span
                  className={`cv-ader ${u.aderencia || ""}`}
                  title={u.observacao || (u.editado ? "A SDR editou o texto do script" : "Texto do script sem edição")}
                  data-testid="aderencia"
                >
                  <ScrollText />
                  {u.aderencia ? ROTULO_ADERENCIA[u.aderencia] : u.editado ? "Script editado" : "Script"}
                  {s ? `: ${s.titulo}, v${u.versao}` : ""}
                </span>
              );
            })()}
          </span>
        )}
        <span className="cv-meta">
          {I.hora(e.em)}
          {sdr && !nota && <CheckCheck />}
        </span>
      </div>,
    );
  });

  const faltam = S.pendentesNoTexto(rascunho);
  const linguagem = S.avisoLinguagem(rascunho);
  const [tentouVar, setTentouVar] = useState(false);
  useEffect(() => setTentouVar(false), [lead.id, faltam.length]);
  const fuAtual = followups(lead, { ...REGUA, agora }).find((x) => x.devido && !x.feito);
  const opcoesScript = useMemo(
    () => (operacao ? S.scriptsParaLead(scripts, lead, I.proximoPasso(lead, agora).acao, fuAtual?.dia) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scripts, lead, agora, operacao],
  );
  const enviar = () => {
    const t = rascunho.trim();
    if (!t || !acoes) return;
    // Variável sem dado segura o registro até a SDR preencher.
    if (faltam.length) {
      setTentouVar(true);
      selecionarVariavel(campoRef?.current || null);
      return;
    }
    // Promessa ou urgência falsa: o aviso aparece e nada é registrado.
    if (linguagem.length) return;
    const fu = fuAtual;
    const payload: Record<string, any> = fu ? { followup_dia: fu.dia } : {};
    if (uso) Object.assign(payload, { script_id: uso.script_id, versao: uso.versao, editado: t !== uso.inserido.trim() });
    if (acoes.agir(lead.id, "mensagem", payload, t)) {
      setRascunho?.("");
      limparUso?.();
    }
  };

  return (
    <main className="cv-chat" aria-label={`Conversa com ${lead.nome}`}>
      <header className="cv-ch">
        <Avatar l={lead} size="sm" />
        <div className="cv-who-h">
          <b data-testid="nome-lead">{lead.nome}</b>
          <span>
            {lead.especialidade} em {lead.cidade}
          </span>
        </div>
        <div className="cv-acts">
          {min !== null && !copiloto && <Espera min={min} longo />}
          {operacao && (
            <>
              <button
                className="cv-ib"
                title="Registrar ligação"
                aria-label="Registrar ligação"
                disabled={lead.nao_contatar}
                onClick={() => acoes!.dialogo("ligacao", lead.id)}
              >
                <Phone />
              </button>
              <button
                className="cv-btn pri"
                aria-label="Agendar call"
                title="Agendar call"
                disabled={lead.nao_contatar}
                onClick={() => abrirAgenda(acoes!, lead)}
              >
                <CalendarCheck />
                <span>Agendar call</span>
              </button>
              <div className="cv-menu-wrap" ref={menuRef}>
                <button
                  className="cv-ib"
                  aria-label="Mais ações"
                  aria-expanded={menu === "mais"}
                  onClick={() => setMenu(menu === "mais" ? null : "mais")}
                >
                  <MoreVertical />
                </button>
                {menu === "mais" && (
                  <div className="cv-menu" role="menu">
                    <button role="menuitem" disabled={lead.nao_contatar} onClick={() => { setMenu(null); acoes!.mover(lead); }}>
                      <ArrowRight /> Mover etapa
                    </button>
                    <button role="menuitem" onClick={() => { setMenu(null); acoes!.editar(lead.id); }}>
                      <Pencil /> Editar ficha
                    </button>
                    <button role="menuitem" disabled={lead.nao_contatar} onClick={() => { setMenu(null); acoes!.dialogo("requalificar", lead.id); }}>
                      <RotateCcw /> Registrar requalificação
                    </button>
                    <button role="menuitem" disabled={!lead.calls.length} onClick={() => { setMenu(null); acoes!.dialogo("pagamento", lead.id); }}>
                      <Check /> Registrar sinal
                    </button>
                    <button
                      role="menuitem"
                      disabled={lead.nao_contatar}
                      data-testid="pedir-indicacao"
                      onClick={() => {
                        setMenu(null);
                        acoes!.agir(lead.id, "indicacao", { acao: "pediu" }, "Pedido de indicação registrado.");
                      }}
                    >
                      <HeartHandshake /> Registrar pedido de indicação
                    </button>
                    <hr />
                    <button role="menuitem" onClick={() => { setMenu(null); setEventosCrm?.(!eventosCrm); }}>
                      {eventosCrm ? <EyeOff /> : <Eye />}
                      {eventosCrm ? "Esconder eventos do CRM" : "Mostrar eventos do CRM"}
                      <Kbd>E</Kbd>
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
          {!copiloto && (
            <button
              className="cv-ib"
              aria-label="Abrir copiloto"
              title="Abrir copiloto (C)"
              onClick={() => setCopiloto(true)}
            >
              <PanelRightOpen />
            </button>
          )}
        </div>
      </header>
      <nav className="cv-trail" aria-label="Etapa no funil">
        {passos.map((p, i) => (
          <span className="cv-tseg" key={p.id}>
            {i > 0 && (
              <span
                className={`cv-tline ${p.estado === "feito" || p.estado === "atual" ? "done" : ""} ${p.estado === "sugerida" ? "next" : ""}`}
              />
            )}
            <button
              className={`cv-tstep ${p.estado} ${i === iProximo ? "proximo" : ""}`}
              style={p.estado === "atual" ? { ["--c" as string]: I.corEtapa(p.id) } : undefined}
              disabled={!operacao || lead.nao_contatar || p.estado === "atual"}
              onClick={() => acoes?.mover(lead, p.id)}
              title={
                p.estado === "sugerida"
                  ? `IA sugere ${p.nome}`
                  : operacao && p.estado !== "atual"
                    ? `Mover para ${p.nome}`
                    : p.nome
              }
            >
              <i />
              <span className="cv-tl">{p.nome}</span>
            </button>
          </span>
        ))}
        {saida && (
          <span className="cv-tsaida">
            <EtapaTag etapa={lead.etapa} />
          </span>
        )}
      </nav>
      <div className="cv-stream" ref={stream}>
        <div className="cv-stream-in">
          {itens.length ? itens : <div className="cv-empty">A conversa começa no primeiro contato.</div>}
        </div>
      </div>
      {operacao && !lead.nao_contatar && (
        <>
          {reagendar && (
            <div className="au-reagendar" role="note" data-testid="sugestao-reagendar">
              <span>
                {primeiroNome(lead.nome)} avisou que não vai poder na call de {diaHora(reagendar.call.inicio)}.
              </span>
              <button
                className="cv-btn pri"
                onClick={() => acoes!.agir(lead.id, "agenda", payloadReagendar(reagendar), "Call reagendada a pedido do lead.")}
              >
                Reagendar para {diaHora(reagendar.novoInicio)}
              </button>
            </div>
          )}
          {sugestoes.length > 0 && (
            <div className="cv-assist" aria-label="Respostas sugeridas">
              <span className="cv-assist-l">
                <Sparkles /> Sugestões
              </span>
              <div className="cv-assist-chips">
                {sugestoes.map((s, i) => (
                  <button
                    key={s}
                    className="cv-qr"
                    title={s}
                    onClick={() => {
                      setRascunho?.(s);
                      campoRef?.current?.focus();
                    }}
                  >
                    <span>{s}</span>
                    <Kbd>{i + 1}</Kbd>
                  </button>
                ))}
              </div>
            </div>
          )}
          {uso && rascunho.trim() && (
            <p className="cv-script-tag" data-testid="script-no-campo">
              <ScrollText size={14} /> Script <b>{uso.titulo}</b> v{uso.versao}
              {rascunho.trim() !== uso.inserido.trim() && <span>, editado pela SDR</span>}
            </p>
          )}
          {faltam.length > 0 && (
            <p className={`cv-varwarn ${tentouVar ? "bloq" : ""}`} role={tentouVar ? "alert" : undefined} data-testid="aviso-variavel">
              <AlertCircle />
              <span>
                Preencha {faltam.map((v) => <code key={v}>{`{{${v}}}`}</code>).reduce<ReactNode[]>((a, c, k) => (k ? [...a, ", ", c] : [c]), [])} antes de registrar.
                {tentouVar && " O Enter só registra depois disso."}
              </span>
              <span className="sc-grow" />
              <button onClick={() => selecionarVariavel(campoRef?.current || null)}>Ir para o campo</button>
            </p>
          )}
          {linguagem.map((a) => (
            <p key={a.regra} className="cv-varwarn bloq" role="alert" data-testid="aviso-linguagem">
              <AlertCircle />
              <span>
                <b>{a.rotulo}</b>: “{a.trecho}”. {a.dica}
              </span>
            </p>
          ))}
          <div className="cv-composer sp-wrap">
            {picker && (
              <ScriptPicker
                opcoes={opcoesScript}
                usar={(sc) => usarScript?.(sc)}
                fechar={() => {
                  setPicker?.(false);
                  campoRef?.current?.focus();
                }}
              />
            )}
            <button
              className={`cv-plus ${picker ? "on" : ""}`}
              aria-label="Scripts aprovados (S)"
              title="Scripts aprovados (S)"
              aria-expanded={picker}
              onClick={() => setPicker?.(!picker)}
            >
              <ScrollText />
            </button>
            <div className="cv-menu-wrap" ref={anexoRef}>
              <button
                className={`cv-plus ${menu === "anexo" ? "on" : ""}`}
                aria-label="Anexar e ações do CRM"
                aria-expanded={menu === "anexo"}
                onClick={() => setMenu(menu === "anexo" ? null : "anexo")}
              >
                <Plus />
              </button>
              {menu === "anexo" && (
                <div className="cv-attach" role="menu">
                  <span className="cv-attach-h">Anexar</span>
                  <div className="cv-attach-grid">
                    <button role="menuitem" disabled title="Na demonstração não há arquivos">
                      <i className="c1"><FileText /></i>Arquivo
                    </button>
                    <button role="menuitem" disabled title="Na demonstração não há imagens">
                      <i className="c2"><Image /></i>Foto
                    </button>
                    <button role="menuitem" onClick={() => { setMenu(null); acoes!.dialogo("resumo", lead.id); }}>
                      <i className="c3"><Mic /></i>Resumo falado
                    </button>
                  </div>
                  <span className="cv-attach-h">CRM</span>
                  <div className="cv-attach-grid">
                    <button role="menuitem" onClick={() => { setMenu(null); abrirAgenda(acoes!, lead); }}>
                      <i className="c4"><CalendarDays /></i>Agendar call
                    </button>
                    <button role="menuitem" onClick={() => { setMenu(null); setRascunho?.(`${primeiroNome(lead.nome)}, te mando o formulário rápido pra eu entender seu momento: [link do formulário]`); campoRef?.current?.focus(); }}>
                      <i className="c5"><Link2 /></i>Link do BANT
                    </button>
                    <button role="menuitem" onClick={() => { setMenu(null); acoes!.dialogo("ligacao", lead.id); }}>
                      <i className="c6"><PhoneCall /></i>Registrar ligação
                    </button>
                    {call && (
                      <>
                        <button role="menuitem" onClick={() => { setMenu(null); acoes!.marcar(lead, call.id, "realizada"); }}>
                          <i className="c4"><Check /></i>Call realizada
                        </button>
                        <button role="menuitem" onClick={() => { setMenu(null); acoes!.marcar(lead, call.id, "no_show"); }}>
                          <i className="c7"><AlertCircle /></i>No-show
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
            <div className="cv-box">
              <textarea
                ref={campoRef}
                aria-label="Mensagem"
                rows={1}
                value={rascunho}
                placeholder="Escreva uma mensagem ou / para scripts"
                onChange={(e) => {
                  setRascunho?.(e.target.value);
                  if (!e.target.value.trim()) limparUso?.();
                }}
                onKeyDown={(e) => {
                  if (e.key === "/" && !rascunho) {
                    e.preventDefault();
                    setPicker?.(true);
                    return;
                  }
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    enviar();
                  }
                  if (e.key === "Escape") (e.target as HTMLTextAreaElement).blur();
                }}
              />
              <span className="cv-sim">simulação, não envia</span>
              <Smile className="cv-emoji" aria-hidden="true" />
            </div>
            {rascunho.trim() ? (
              <button className="cv-send" aria-label="Enviar (simulação)" onClick={enviar}>
                <SendHorizontal />
              </button>
            ) : (
              <button
                className="cv-send"
                aria-label="Gravar resumo falado"
                title="Resumo falado"
                onClick={() => acoes!.dialogo("resumo", lead.id)}
              >
                <Mic />
              </button>
            )}
          </div>
        </>
      )}
      {operacao && lead.nao_contatar && (
        <div className="cv-blocked">
          <Ban /> O lead pediu para não receber contato. Nada sai desta conversa.
        </div>
      )}
    </main>
  );
}

/* ================================================================== */
/*  Copiloto (direita)                                                 */
/* ================================================================== */

function AnelBant({ lead }: { lead: Lead }) {
  const f = fatosEfetivos(lead);
  const ordem = ["orcamento", "decisor", "necessidade", "prazo"] as const;
  const r = 22,
    c = 2 * Math.PI * r,
    seg = c / 4,
    gap = 5;
  const feitos = ordem.filter((k) => f?.bant[k].status === "colhido").length;
  return (
    <svg className="cv-ring" viewBox="0 0 54 54" role="img" aria-label={`BANT ${feitos} de 4`}>
      <circle cx="27" cy="27" r={r} fill="none" stroke="var(--line)" strokeWidth="6" />
      {ordem.map((k, i) => {
        const st = f?.bant[k].status || "nao_colhido";
        if (st === "nao_colhido") return null;
        return (
          <circle
            key={k}
            cx="27"
            cy="27"
            r={r}
            fill="none"
            stroke={st === "colhido" ? "var(--primary)" : "var(--gold)"}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={`${seg - gap} ${c - seg + gap}`}
            strokeDashoffset={-(i * seg) - gap / 2}
            transform="rotate(-90 27 27)"
          />
        );
      })}
      <text x="27" y="31.5" textAnchor="middle" className="cv-ring-t">
        {feitos}/4
      </text>
    </svg>
  );
}

function Copiloto({
  lead,
  agora,
  acoes,
  verTrecho,
  usarResposta,
  fechar,
  ativo,
  scripts = [],
  usarScript,
  playbook,
}: {
  lead: Lead;
  agora: string;
  acoes?: AcoesConversa;
  verTrecho: (trecho: string, chave: string) => void;
  usarResposta: (texto: string) => void;
  fechar: () => void;
  ativo: string | null;
  scripts?: Script[];
  usarScript?: (s: Script) => void;
  playbook?: Playbook;
}) {
  const [dispensado, setDispensado] = useState<Record<string, string>>({});
  const [origemNova, setOrigemNova] = useState("");
  const naoBatem = incoerencias(lead);
  // Reunião de 13/11: prova social autorizada da especialidade, do contato até a call.
  const prova =
    !lead.nao_contatar && ["contatado", "respondido", "qualificacao", "agendado", "no-show", "call_feita"].includes(lead.etapa)
      ? provaSugerida(lead)
      : null;
  const provaUsada = !!prova && lead.eventos.some((e) => e.payload?.prova_id === prova.id);
  const f = fatosEfetivos(lead);
  const passo = I.proximoPasso(lead, agora);
  const respostas = I.respostas(lead, agora);
  const lista = I.checklist(lead);
  // Aderência ao roteiro entra no checklist como ponto forte ou oportunidade, sem nota.
  const roteiro = aderenciaConversa(lead);
  if (roteiro) {
    const ev = lead.eventos.find((x) => x.id === roteiro.evento_id);
    const item = {
      item: "roteiro",
      rotulo: "Seguiu o roteiro",
      resultado: (roteiro.resultado === "forte" ? "fez" : "parcial") as "fez" | "parcial",
      observacao: roteiro.observacao,
      trecho: ev?.texto || "",
    };
    if (roteiro.resultado === "forte") lista.fortes.push(item);
    else lista.oportunidades.push(item);
  }
  const ultimaMov = lead.historico.at(-1);
  const callAlvo =
    I.callParaMarcar(lead, agora) || I.proximaCall(lead, agora) || lead.calls.at(-1) || null;
  const editado = (k: string) =>
    Object.entries(lead.edicoes).find(([campo]) => campo.startsWith(`fatos.bant.${k}`))?.[1];
  const novaDepoisDaAnalise = I.sugestaoVencida(lead);
  const [realce, setRealce] = useState(false);
  useEffect(() => {
    if (!realce) return;
    const t = setTimeout(() => setRealce(false), 1600);
    return () => clearTimeout(t);
  }, [realce]);
  const pendentes = (["orcamento", "decisor", "necessidade", "prazo"] as const).filter(
    (k) => !f || f.bant[k].status !== "colhido",
  );
  const quem = I.quemDecide(lead);
  const heroOculto = dispensado[lead.id] === passo.titulo;
  const fuItem = followups(lead, { ...REGUA, agora }).find((x) => x.devido && !x.feito);
  const fuDia = fuItem?.dia;
  // No follow-up, vale o script que a cadência do lead vincula à etapa.
  const daCadencia = passo.acao === "followup" && fuItem ? scriptDaEtapaCadencia(fuItem, scripts) : null;
  const daEtapa =
    lead.nao_contatar || !scripts.length
      ? null
      : daCadencia
        ? { script: daCadencia, motivo: `${fuItem!.nome}, D${fuItem!.dia}` }
        : S.scriptDaEtapa(scripts, lead, passo.acao, fuDia);
  const ligar = daEtapa?.script.canal === "ligacao";
  const objecao = !lead.nao_contatar && scripts.length ? S.respostaParaObjecao(scripts, lead) : null;
  const ctxScript = useMemo(() => S.contextoDoLead(lead, agora), [lead, agora]);
  const sinais = sinaisQuente(lead);
  const pbEtapa = playbook ? etapaNoPlaybook(playbook, lead.etapa) : null;
  const antesCall = lead.nao_contatar ? null : checklistCall(lead, agora);
  const confirmacao = scripts.find(
    (s) => s.status === "aprovado" && s.categoria === "confirmacao" && (antesCall?.itens.find((i) => i.id === "uma_hora")?.ok === false ? /1 h/.test(s.titulo) : /véspera/.test(s.titulo)),
  );
  const horario = lead.nao_contatar ? null : horarioDeResposta(lead);

  const agirPasso = () => {
    if (!acoes) return;
    const call = I.callParaMarcar(lead, agora);
    switch (passo.acao) {
      case "aceitar":
        return acoes.aceitar(lead);
      case "marcar_call":
        return call && acoes.marcar(lead, call.id, "realizada");
      case "requalificar":
        return acoes.dialogo("requalificar", lead.id);
      case "agendar":
        return abrirAgenda(acoes, lead);
      case "revisar":
        return setRealce(true);
      default:
        return respostas[0] && usarResposta(respostas[0]);
    }
  };

  return (
    <aside className="cv-cop" aria-label="Copiloto">
      <header className="cv-coph">
        <span className="cv-cop-t">
          <Sparkles /> Copiloto
        </span>
        <span className="cv-cop-s">Lê a conversa, você decide</span>
        <button className="cv-ib" aria-label="Fechar copiloto" onClick={fechar}>
          <PanelRightClose />
        </button>
      </header>
      <div className="cv-copb">
        {!heroOculto && (
          <section className={`cv-hero ${passo.acao === "nenhuma" ? "calm" : ""}`}>
            <span className="cv-hero-k">
              <Target /> Próximo passo
            </span>
            <strong className="cv-hero-h">{passo.titulo}</strong>
            <span className="cv-hero-s">{passo.detalhe}</span>
            {passo.acao === "followup" && fuItem && (
              <span className="cv-hero-canal" data-testid="passo-canal">
                {S.nomeCanal(fuItem.canal)}
                {daEtapa ? `, script ${daEtapa.script.titulo}` : ", sem script aprovado na cadência"}
              </span>
            )}
            {passo.rotulo && (
              <span className="cv-hero-b">
                <button className="w" onClick={agirPasso}>
                  {passo.acao === "aceitar" || passo.acao === "marcar_call" ? (
                    <Check />
                  ) : passo.acao === "agendar" ? (
                    <CalendarCheck />
                  ) : passo.acao === "requalificar" ? (
                    <RotateCcw />
                  ) : passo.acao === "revisar" ? (
                    <Eye />
                  ) : (
                    <SendHorizontal />
                  )}
                  {passo.rotulo}
                </button>
                {passo.acao === "marcar_call" && I.callParaMarcar(lead, agora) ? (
                  <button className="g" onClick={() => acoes?.marcar(lead, I.callParaMarcar(lead, agora)!.id, "no_show")}>
                    No-show
                  </button>
                ) : (
                  <button className="g" onClick={() => setDispensado({ ...dispensado, [lead.id]: passo.titulo })}>
                    Dispensar
                  </button>
                )}
              </span>
            )}
          </section>
        )}

        {daEtapa && (
          <section className="cv-card cv-scr-card" data-testid="script-da-etapa">
            <div className="cv-crow">
              <span className="cv-lbl">
                <ScrollText /> Script da etapa
              </span>
              <span className="cv-mini">{daEtapa.motivo}</span>
            </div>
            <b>{daEtapa.script.titulo}</b>
            <p className="cv-scr-t">
              {S.partes(S.preencher(daEtapa.script.corpo, ctxScript).texto).map((p, i) =>
                p.variavel ? (
                  <mark key={i} className="sc-var falta">
                    {p.texto}
                  </mark>
                ) : (
                  <span key={i}>{p.texto}</span>
                ),
              )}
            </p>
            <div className="cv-scr-a">
                {ligar ? (
                  <button className="cv-btn" onClick={() => acoes?.dialogo("ligacao", lead.id, fuDia !== undefined ? { dia: fuDia } : undefined)}>
                    <PhoneCall /> Registrar ligação
                  </button>
                ) : (
                  <button className="cv-btn" onClick={() => usarScript?.(daEtapa.script)}>
                    <SendHorizontal /> Usar script
                  </button>
                )}
                <span className="cv-mini">Aprovado, v{daEtapa.script.versao}</span>
              </div>
          </section>
        )}
        {prova && (
          <section className="cv-card cv-scr-card" data-testid="prova-sugerida">
            <div className="cv-crow">
              <span className="cv-lbl">
                <Image /> Prova social
              </span>
              <span className="cv-mini">{prova.especialidade === "Todas" ? "Serve para todas" : prova.especialidade}</span>
            </div>
            <b>{prova.titulo}</b>
            <p className="cv-scr-t">
              {NOME_TIPO_PROVA[prova.tipo]}
              {prova.duracao ? `, ${prova.duracao}` : ""}. Autorizada para uso.
            </p>
            <div className="cv-scr-a">
              <button className="cv-btn" onClick={() => acoes?.agir(lead.id, "mensagem", { prova_id: prova.id }, textoProva(prova))}>
                <SendHorizontal /> Usar no WhatsApp
              </button>
              {provaUsada && <span className="cv-mini">Já foi nesta conversa</span>}
            </div>
          </section>
        )}
        {objecao && objecao.script.id !== daEtapa?.script.id && (
          <section className="cv-card cv-scr-card" data-testid="objecao-aprovada">
            <div className="cv-crow">
              <span className="cv-lbl">
                <ScrollText /> Objeção: {objecao.objecao}
              </span>
            </div>
            <p className="cv-scr-t">{S.preencher(objecao.script.corpo, ctxScript).texto}</p>
            <div className="cv-scr-a">
                <button className="cv-btn" onClick={() => usarScript?.(objecao.script)}>
                  <SendHorizontal /> Usar resposta aprovada
                </button>
              </div>
          </section>
        )}

        <section className={`cv-card ${realce ? "realce" : ""}`}>
          <div className="cv-crow">
            <span className="cv-lbl">Etapa</span>
            <EtapaTag etapa={lead.etapa} testid="etapa-atual" />
          </div>
          {ultimaMov && (
            <p className="cv-mini">
              Desde {I.quando(lead.etapa_desde, agora)}.{" "}
              {ultimaMov.ator === "ia_aceita"
                ? `Sugerido pela IA, aceito por ${primeiroNome(ultimaMov.quem)}.`
                : ultimaMov.ator === "sistema"
                  ? "Movido pelo sistema."
                  : `Movido por ${primeiroNome(ultimaMov.quem)}.`}
            </p>
          )}
          {pbEtapa && (
            <p className="cv-mini cv-pb" data-testid="playbook-etapa" title={`Sai quando: ${pbEtapa.saida}`}>
              <ScrollText /> No playbook: {pbEtapa.sdr_faz[0]}
            </p>
          )}
          {lead.sugestao && (
            <div className="cv-sug">
              <div className="cv-sug-h">
                <Sparkles />
                <b>IA sugere {nomeEtapa(lead.sugestao.etapa as Etapa)}</b>
                <span className="cv-conf" title="Confiança da leitura">
                  {Math.round(lead.sugestao.confianca * 100)}%
                </span>
              </div>
              <p>{lead.sugestao.motivo}</p>
              {novaDepoisDaAnalise && (
                <span className="cv-warn">
                  <AlertCircle />
                  A conversa andou depois desta leitura. Confira antes de aceitar.
                </span>
              )}
              <div className="cv-sug-a">
                  {I.exigeRequalificacao(lead) ? (
                    <button
                      className="y"
                      aria-label="Registrar requalificação"
                      onClick={() => acoes?.dialogo("requalificar", lead.id)}
                    >
                      <RotateCcw /> Requalificar <Kbd>A</Kbd>
                    </button>
                  ) : (
                    <button
                      className={novaDepoisDaAnalise ? "" : "y"}
                      aria-label="Aceitar"
                      onClick={() => acoes?.aceitar(lead)}
                    >
                      <Check /> Aceitar <Kbd>A</Kbd>
                    </button>
                  )}
                  <button aria-label="Recusar" onClick={() => acoes?.recusar(lead)}>
                    <X /> Recusar <Kbd>X</Kbd>
                  </button>
                </div>
              {I.exigeRequalificacao(lead) && (
                <span className="cv-sug-n">
                  Para desqualificar, registre antes como tentou requalificar: urgência, valor e recursos.
                </span>
              )}
            </div>
          )}
          {!lead.sugestao && lead.revisao && (
            <div className="cv-sug">
              <div className="cv-sug-h">
                <Sparkles />
                <b>IA em dúvida: {nomeEtapa(lead.revisao.etapa as Etapa)}</b>
                <span className="cv-conf" title="Confiança da leitura">
                  {Math.round(lead.revisao.confianca * 100)}%
                </span>
              </div>
              <p>A confiança ficou abaixo do mínimo. Quem decide é a SDR.</p>
              <div className="cv-sug-a">
                  <button onClick={() => acoes?.mover(lead, lead.revisao!.etapa as Etapa)}>
                    <ArrowRight /> Revisar e mover
                  </button>
                </div>
            </div>
          )}
          {lead.bant_fora && !lead.requalificado && !lead.nao_contatar && !I.exigeRequalificacao(lead) && (
            <p className="cv-note">
              <AlertCircle /> Formulário fora do critério. Tente requalificar antes de descartar.
            </p>
          )}
        </section>

        {naoBatem.length > 0 && (
          <section className="cv-card" data-testid="incoerencias">
            <div className="cv-crow">
              <span className="cv-lbl">
                <Shuffle /> Respostas que não batem
              </span>
              <span className="cv-mini">Confirme com o lead</span>
            </div>
            <ul className="cv-inc">
              {naoBatem.map((x) => (
                <li key={x.id}>{x.texto}</li>
              ))}
            </ul>
          </section>
        )}
        {lead.origem === REVISAR && !lead.nao_contatar && acoes && (
          <section className="cv-card" data-testid="classificar-origem">
            <div className="cv-crow">
              <span className="cv-lbl">
                <CircleHelp /> Origem desconhecida
              </span>
            </div>
            <p className="cv-scr-t">
              Chegou sem uma origem que o CRM reconheça{lead.sub_origem ? ` (veio como “${lead.sub_origem}”)` : ""}. Confira a campanha ou pergunte ao
              lead e classifique.
            </p>
            <div className="cv-scr-a">
              <select className="input" aria-label="Origem do lead" value={origemNova} onChange={(e) => setOrigemNova(e.target.value)}>
                <option value="">Escolha a origem</option>
                {ORIGENS_V2.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
              <button
                className="cv-btn"
                disabled={!origemNova}
                onClick={() => {
                  if (acoes.agir(lead.id, "edicao_sdr", { campo: "origem", valor: origemNova }, `Origem classificada pela SDR: ${origemNova}.`)) setOrigemNova("");
                }}
              >
                <Check /> Classificar
              </button>
            </div>
          </section>
        )}

        <section className="cv-card">
          <div className="cv-bh">
            <AnelBant lead={lead} />
            <div>
              <b>BANT na conversa</b>
              <span>
                {pendentes.length === 0
                  ? "Os quatro confirmados na conversa"
                  : pendentes.includes("decisor") && quem
                    ? `Falta confirmar ${quem.neutro} na call`
                    : `Falta: ${pendentes.map((k) => BANT[k].toLowerCase()).join(", ")}`}
              </span>
            </div>
          </div>
          <ul className="cv-bl">
            {(["orcamento", "decisor", "necessidade", "prazo"] as const).map((k) => {
              const b = f?.bant[k];
              const st = b?.status || "nao_colhido";
              const ed = editado(k);
              const chave = `bant.${k}`;
              return (
                <li key={k} className={ativo === chave ? "focus" : ""}>
                  <button
                    className="cv-bl-b"
                    disabled={!b?.trecho}
                    onClick={() => b?.trecho && verTrecho(b.trecho, chave)}
                    title={b?.trecho ? "Ver o trecho na conversa" : undefined}
                  >
                    <span className={`cv-bi ${st}`}>
                      {st === "colhido" ? <Check /> : st === "parcial" ? <Clock3 /> : <CircleDashed />}
                    </span>
                    <span className="cv-bt">
                      <b>
                        {BANT[k]}
                        {st === "parcial" && <em className="tag">parcial</em>}
                        {ed ? <em className="src">SDR</em> : b?.resumo ? <em className="src ia">IA</em> : null}
                      </b>
                      <span>
                        {b?.resumo || (st === "nao_colhido" ? "Ainda não apareceu na conversa" : "")}
                      </span>
                      {k === "orcamento" && lead.formulario && (
                        <span className="cv-form">Formulário: {lead.formulario.faturamento}</span>
                      )}
                      {k === "prazo" && lead.formulario && (
                        <span className="cv-form">Formulário: {lead.formulario.prazo}</span>
                      )}
                    </span>
                    {b?.trecho && <span className="cv-go">ver</span>}
                  </button>
                </li>
              );
            })}
          </ul>
          {!!f?.decisores.length && (
            <div className="cv-dec">
              <span className="cv-lbl">Quem decide</span>
              {f.decisores.map((d, i) => (
                <span
                  key={d.papel + i}
                  className={`cv-dchip ${d.vai_estar_na_call === "sim" ? "ok" : d.vai_estar_na_call === "nao" ? "no" : "pend"}`}
                  title={
                    d.vai_estar_na_call === "sim"
                      ? "Confirmou presença na call"
                      : d.vai_estar_na_call === "nao"
                        ? "Não vai estar na call"
                        : "Presença ainda não confirmada"
                  }
                >
                  {I.nomePapel(d.papel)}
                  {d.vai_estar_na_call === "sim" ? <Check /> : d.vai_estar_na_call === "nao" ? <X /> : <Clock3 />}
                </span>
              ))}
            </div>
          )}
        </section>

        {(lista.fortes.length > 0 || lista.oportunidades.length > 0) && (
          <section className="cv-card">
            <div className="cv-crow">
              <span className="cv-lbl">
                <ListChecks /> Checklist da conversa
              </span>
            </div>
            {lista.fortes.length > 0 && (
              <>
                <p className="cv-clh">Pontos fortes</p>
                <ul className="cv-cl">
                  {lista.fortes.map((x) => (
                    <li key={x.item} title={x.observacao}>
                      <span className="cv-bi colhido">
                        <Check />
                      </span>
                      {x.rotulo}
                    </li>
                  ))}
                </ul>
              </>
            )}
            {lista.oportunidades.length > 0 && (
              <>
                <p className="cv-clh">Oportunidades</p>
                <ul className="cv-cl">
                  {lista.oportunidades.map((x) => (
                    <li key={x.item} className="op" title={x.observacao}>
                      <button
                        disabled={!x.trecho}
                        onClick={() => x.trecho && verTrecho(x.trecho, "q." + x.item)}
                      >
                        <span className={`cv-bi ${x.resultado === "parcial" ? "parcial" : "nao_colhido"}`}>
                          {x.resultado === "parcial" ? <Clock3 /> : <CircleDashed />}
                        </span>
                        {x.rotulo}
                      </button>
                    </li>
                  ))}
                </ul>
                <p className="cv-mini">Toque numa oportunidade para ver o momento na conversa.</p>
              </>
            )}
          </section>
        )}

        {callAlvo && (
          <section className="cv-card cv-callc">
            <span className="cv-cal">
              <small>{new Date(callAlvo.inicio).toLocaleString("pt-BR", { timeZone: "America/Fortaleza", weekday: "short" }).replace(".", "")}</small>
              <b>{new Date(callAlvo.inicio).toLocaleString("pt-BR", { timeZone: "America/Fortaleza", day: "2-digit" })}</b>
            </span>
            <span className="cv-ct">
              <b>Call às {I.hora(callAlvo.inicio)}</b>
              <span>
                {callAlvo.status === "agendada"
                  ? ms(callAlvo.inicio) <= ms(agora)
                    ? "Aguardando a SDR marcar"
                    : "Agendada"
                  : callAlvo.status === "no_show"
                    ? "No-show"
                    : callAlvo.status === "realizada"
                      ? "Realizada"
                      : callAlvo.status === "reagendada"
                        ? "Reagendada"
                        : "Cancelada"}
              </span>
            </span>
            <span className={`cv-warn-pill ${callAlvo.decisor_confirmado ? "ok" : ""}`}>
              {callAlvo.decisor_confirmado ? "Decisor confirmado" : "Decisor pendente"}
            </span>
          </section>
        )}

        {(sinais.length > 0 || horario) && (
          <section className="cv-card" data-testid="sinais-lead">
            <div className="cv-crow">
              <span className="cv-lbl">
                <Flame /> {sinais.length >= 2 ? "Lead quente" : "Sinais de compra"}
              </span>
            </div>
            {sinais.length > 0 && (
              <div className="cv-sinais">
                {sinais.map((x) => (
                  <span key={x} className="cv-dchip ok">
                    {x}
                  </span>
                ))}
              </div>
            )}
            {horario && (
              <p className="cv-mini">
                {horario.periodo}. {horario.ligar}.
              </p>
            )}
          </section>
        )}

        {antesCall && (
          <section className="cv-card" data-testid="checklist-call">
            <div className="cv-crow">
              <span className="cv-lbl">
                <ListChecks /> Antes da call
              </span>
              <span className="cv-mini">{antesCall.faltando.length ? `${antesCall.faltando.length} pendente${antesCall.faltando.length > 1 ? "s" : ""}` : "Tudo certo"}</span>
            </div>
            <ul className="cv-cl">
              {antesCall.itens.map((i) => (
                <li key={i.id} className={i.ok === false ? "op" : ""} title={i.detalhe}>
                  <span className={`cv-bi ${i.ok ? "colhido" : i.ok === false ? "nao_colhido" : "parcial"}`}>{i.ok ? <Check /> : i.ok === false ? <CircleDashed /> : <Clock3 />}</span>
                  <span>
                    {i.rotulo}
                    <small className="cv-mini"> {i.detalhe}</small>
                  </span>
                </li>
              ))}
            </ul>
            {confirmacao && antesCall.itens.some((i) => (i.id === "vespera" || i.id === "uma_hora") && i.ok === false) && (
              <button className="cv-btn" onClick={() => usarScript?.(confirmacao)}>
                <SendHorizontal /> Usar {confirmacao.titulo.toLowerCase()}
              </button>
            )}
            {antesCall.faltando.length > 0 && <p className="cv-mini">Faltando a menos de 24 h da call, vira pendência do gestor.</p>}
            <details className="au-prevencao" data-testid="prevencao-call">
              <summary>8 perguntas que previnem objeção na call</summary>
              <ul>
                {antesCall.prevencao.map((p) => (
                  <li key={p.pergunta}>
                    {p.pergunta}
                    <small>Evita: {p.evita.join("; ")}</small>
                  </li>
                ))}
              </ul>
            </details>
          </section>
        )}

        <details className="cv-card cv-more">
          <summary>
            <span className="cv-lbl">Detalhes do lead</span>
            <ChevronRight />
          </summary>
          <dl>
            <dt>SDR</dt>
            <dd>{sdrNome(lead.sdr_id)}</dd>
            <dt>Origem</dt>
            <dd>{lead.origem}</dd>
            {f?.quem_indicou.nome && (
              <>
                <dt>Indicação</dt>
                <dd>{f.quem_indicou.nome}</dd>
              </>
            )}
            {f?.dor.texto && (
              <>
                <dt>Dor</dt>
                <dd>“{f.dor.texto}”</dd>
              </>
            )}
            {f?.desejo.texto && (
              <>
                <dt>Desejo</dt>
                <dd>“{f.desejo.texto}”</dd>
              </>
            )}
            {!!f?.objecoes.length && (
              <>
                <dt>Objeções</dt>
                <dd>
                  {f.objecoes.map((o, i) => (
                    <span key={i} className="cv-obj">
                      {o.texto} {o.tratada ? "· tratada" : "· pendente"}
                    </span>
                  ))}
                </dd>
              </>
            )}
            {lead.formulario && (
              <>
                <dt>Formulário</dt>
                <dd>
                  {lead.formulario.semana}, {lead.formulario.faturamento}, {lead.formulario.prazo.toLowerCase()}
                </dd>
              </>
            )}
            <dt>Telefone</dt>
            <dd>{lead.telefone} (fictício)</dd>
          </dl>
          <button className="cv-btn" onClick={() => acoes?.editar(lead.id)}>
              <Pencil /> Editar ficha
            </button>
        </details>
      </div>
    </aside>
  );
}

/* ================================================================== */
/*  Paleta de comandos e atalhos                                       */
/* ================================================================== */

type Comando = { id: string; rotulo: string; grupo: string; dica?: string; rodar: () => void };

function Paleta({ comandos, fechar }: { comandos: Comando[]; fechar: () => void }) {
  const [q, setQ] = useState("");
  const [i, setI] = useState(0);
  const norm = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const lista = comandos.filter((c) => norm(c.rotulo + " " + c.grupo).includes(norm(q))).slice(0, 9);
  useEffect(() => setI(0), [q]);
  const rodar = (c?: Comando) => {
    if (!c) return;
    fechar();
    setTimeout(c.rodar, 0);
  };
  return (
    <Dialog.Root open onOpenChange={(o) => !o && fechar()}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="cv-palette" aria-describedby={undefined}>
          <Dialog.Title className="sr-only">Paleta de comandos</Dialog.Title>
          <div className="cv-pal-in">
            <Command />
            <input
              autoFocus
              placeholder="Abrir lead, mover etapa, agendar, trocar tema…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setI((x) => Math.min(x + 1, lista.length - 1));
                }
                if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setI((x) => Math.max(x - 1, 0));
                }
                if (e.key === "Enter") rodar(lista[i]);
              }}
            />
            <Kbd>Esc</Kbd>
          </div>
          <ul className="cv-pal-list" role="listbox">
            {lista.map((c, k) => (
              <li key={c.id} role="option" aria-selected={k === i}>
                <button className={k === i ? "on" : ""} onMouseEnter={() => setI(k)} onClick={() => rodar(c)}>
                  <span className="g">{c.grupo}</span>
                  <span className="r">{c.rotulo}</span>
                  {c.dica && <Kbd>{c.dica}</Kbd>}
                </button>
              </li>
            ))}
            {!lista.length && <li className="cv-pal-empty">Nada encontrado.</li>}
          </ul>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Atalhos({ fechar }: { fechar: () => void }) {
  const linhas: [string, string][] = [
    ["↑ ↓  ou  J K", "Navegar pela lista"],
    ["Enter", "Escrever na conversa"],
    ["/", "Buscar"],
    ["⌘K  ou  Ctrl K", "Paleta de comandos"],
    ["A  /  X", "Aceitar / recusar sugestão da IA"],
    ["1  2  3", "Usar resposta sugerida"],
    ["S", "Scripts aprovados; no campo vazio, /"],
    ["E", "Mostrar ou esconder eventos do CRM"],
    ["C", "Abrir ou fechar o copiloto"],
    ["?", "Esta lista"],
  ];
  return (
    <Dialog.Root open onOpenChange={(o) => !o && fechar()}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dialog cv-help">
          <Dialog.Title asChild>
            <h2>
              <Keyboard /> Atalhos
            </h2>
          </Dialog.Title>
          <Dialog.Description className="dialog-description">
            Tudo na tela Conversas funciona só com o teclado.
          </Dialog.Description>
          <Dialog.Close className="icon-btn dialog-close" aria-label="Fechar">
            <X size={18} />
          </Dialog.Close>
          <dl className="cv-help-l">
            {linhas.map(([k, v]) => (
              <div key={k}>
                <dt>
                  <Kbd>{k}</Kbd>
                </dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/* ================================================================== */
/*  Tela Conversas                                                     */
/* ================================================================== */

const FILTROS: { id: I.FiltroInbox; nome: string; icone: ReactNode }[] = [
  { id: "responder", nome: "Responder agora", icone: <span className="dot" /> },
  { id: "quentes", nome: "Quentes", icone: <Flame /> },
  { id: "ia", nome: "Sugestões da IA", icone: <Sparkles /> },
  { id: "calls", nome: "Calls", icone: <CalendarDays /> },
  { id: "aguardando_agendamento", nome: "Aguardando agendamento", icone: <CalendarClock /> },
  { id: "agendados", nome: "Agendados", icone: <CalendarCheck /> },
  { id: "parados", nome: `Parados +${REGUA.paradoHoras}h`, icone: <Clock3 /> },
  { id: "sem_contato", nome: `${REGUA.semContatoDias ?? 7} dias sem chamar`, icone: <PhoneOff /> },
  { id: "todos", nome: "Tudo", icone: null },
];

export function Conversas({
  leads,
  selected,
  setSelected,
  acoes,
  scripts = [],
  entrada = null,
  consumirEntrada,
  playbook,
}: {
  leads: Lead[];
  selected: string;
  setSelected: (id: string) => void;
  acoes: AcoesConversa;
  scripts?: Script[];
  /** Texto vindo da Prospecção para entrar no campo, com o script de origem. */
  entrada?: { lead: string; texto: string; script?: { id: string; versao: number; titulo: string } } | null;
  consumirEntrada?: () => void;
  playbook?: Playbook;
}) {
  const agora = REGUA.agora;
  const [filtro, setFiltro] = useUiState<I.FiltroInbox>("conversas.filtro", "todos");
  const [sdr, setSdr] = useUiState("conversas.sdr", "todas");
  const [busca, setBusca] = useUiState("conversas.busca", "");
  const [ordem, setOrdem] = useUiState<"prioridade" | "recentes">("conversas.ordem", "prioridade");
  const [eventosCrm, setEventosCrm] = useState(true);
  const [copiloto, setCopiloto] = useState(true);
  const [destaque, setDestaque] = useState<{ ev: string; chave: string } | null>(null);
  const [rascunhos, setRascunhos] = useUiState<Record<string, string>>("conversas.rascunhos", {});
  const [paleta, setPaleta] = useState(false);
  const [ajuda, setAjuda] = useState(false);
  const buscaRef = useRef<HTMLInputElement>(null);
  const campoRef = useRef<HTMLTextAreaElement>(null);
  const lead = leads.find((l) => l.id === selected) || leads[0];
  const rascunho = rascunhos[lead.id] || "";
  const setRascunho = (v: string) => setRascunhos((r) => ({ ...r, [lead.id]: v }));
  const [usos, setUsos] = useUiState<Record<string, UsoScript | undefined>>("conversas.usos", {});
  const [picker, setPicker] = useState(false);
  useEffect(() => setPicker(false), [lead.id]);
  const usarScript = (sc: Script) => {
    const { texto } = S.preencher(sc.corpo, S.contextoDoLead(lead, agora));
    setRascunho(texto);
    setUsos((u) => ({ ...u, [lead.id]: { script_id: sc.id, versao: sc.versao, titulo: sc.titulo, inserido: texto } }));
    setPicker(false);
    setTimeout(() => selecionarVariavel(campoRef.current), 0);
  };
  useEffect(() => {
    if (!entrada) return;
    setRascunhos((r) => ({ ...r, [entrada.lead]: entrada.texto }));
    if (entrada.script)
      setUsos((u) => ({ ...u, [entrada.lead]: { script_id: entrada.script!.id, versao: entrada.script!.versao, titulo: entrada.script!.titulo, inserido: entrada.texto } }));
    consumirEntrada?.();
    setTimeout(() => selecionarVariavel(campoRef.current), 50);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entrada]);

  const norm = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const base = leads.filter(
    (l) =>
      (sdr === "todas" || l.sdr_id === sdr) &&
      (!busca ||
        norm(`${l.nome} ${l.id} ${l.especialidade} ${l.cidade} ${l.telefone}`).includes(norm(busca.trim()))),
  );
  const contagem = Object.fromEntries(
    FILTROS.map((f) => [f.id, base.filter((l) => I.passaFiltro(l, f.id, agora)).length]),
  ) as Record<I.FiltroInbox, number>;
  // A ordem só muda quando a SDR troca filtro, busca ou ordenação.
  // Assim a lista não pula enquanto ela age, e J/K sempre voltam ao mesmo lugar.
  const chaveOrdem = `${filtro}|${sdr}|${busca}|${ordem}`;
  const ordemFixa = useRef<{ chave: string; ids: string[] }>({ chave: "", ids: [] });
  if (ordemFixa.current.chave !== chaveOrdem) {
    ordemFixa.current = {
      chave: chaveOrdem,
      ids: I.ordenar(
        base.filter((l) => I.passaFiltro(l, filtro, agora)),
        ordem,
        agora,
      ).map((l) => l.id),
    };
  }
  const porId = new Map(base.map((l) => [l.id, l]));
  const lista = ordemFixa.current.ids.map((id) => porId.get(id)).filter((l): l is Lead => !!l);

  useEffect(() => setDestaque(null), [lead.id]);
  useEffect(() => {
    if (!destaque) return;
    const t = setTimeout(() => setDestaque(null), 2600);
    return () => clearTimeout(t);
  }, [destaque]);

  const verTrecho = (trecho: string, chave: string) => {
    const id = I.eventoDoTrecho(lead, trecho);
    if (id) setDestaque({ ev: id, chave });
  };
  const usarResposta = (t: string) => {
    setRascunho(t);
    setTimeout(() => campoRef.current?.focus(), 0);
  };

  // Atalhos de teclado
  const estado = useRef({ lista, lead, rascunho });
  estado.current = { lista, lead, rascunho };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaleta(true);
        return;
      }
      const alvo = e.target as HTMLElement;
      if (alvo.closest("input, textarea, select, [contenteditable='true']")) return;
      if (document.querySelector('[role="dialog"]')) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const { lista: ls, lead: l } = estado.current;
      const idx = ls.findIndex((x) => x.id === l.id);
      const ir = (d: number) => {
        const prox = ls[Math.min(Math.max(idx + d, 0), ls.length - 1)];
        if (prox) {
          setSelected(prox.id);
          document
            .querySelector(`[data-testid="conversa-${prox.id}"]`)
            ?.scrollIntoView({ block: "nearest" });
        }
      };
      const k = e.key;
      if (k === "ArrowDown" || k === "j") ir(idx < 0 ? 0 : 1);
      else if (k === "ArrowUp" || k === "k") ir(-1);
      else if (k === "/") buscaRef.current?.focus();
      else if (k === "Enter") campoRef.current?.focus();
      else if (k === "a" && l.sugestao)
        I.exigeRequalificacao(l) ? acoes.dialogo("requalificar", l.id) : acoes.aceitar(l);
      else if (k === "x" && l.sugestao) acoes.recusar(l);
      else if (["1", "2", "3"].includes(k)) {
        const r = I.respostas(l, agora)[Number(k) - 1];
        if (r) usarResposta(r);
      } else if (k === "s" && !l.nao_contatar) setPicker(true);
      else if (k === "e") setEventosCrm((v) => !v);
      else if (k === "c") setCopiloto((v) => !v);
      else if (k === "?") setAjuda(true);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [acoes]);

  const comandos: Comando[] = [
    ...(lead.sugestao
      ? [
          I.exigeRequalificacao(lead)
            ? { id: "aceitar", grupo: lead.nome, rotulo: "Registrar requalificação antes de desqualificar", dica: "A", rodar: () => acoes.dialogo("requalificar", lead.id) }
            : { id: "aceitar", grupo: lead.nome, rotulo: `Aceitar sugestão: ${nomeEtapa(lead.sugestao.etapa as Etapa)}`, dica: "A", rodar: () => acoes.aceitar(lead) },
        ]
      : []),
    { id: "agenda", grupo: lead.nome, rotulo: "Agendar call", rodar: () => abrirAgenda(acoes, lead) },
    { id: "ligacao", grupo: lead.nome, rotulo: "Registrar ligação", rodar: () => acoes.dialogo("ligacao", lead.id) },
    { id: "mover", grupo: lead.nome, rotulo: "Mover etapa", rodar: () => acoes.mover(lead) },
    { id: "resumo", grupo: lead.nome, rotulo: "Resumo falado", rodar: () => acoes.dialogo("resumo", lead.id) },
    { id: "requalificar", grupo: lead.nome, rotulo: "Registrar requalificação", rodar: () => acoes.dialogo("requalificar", lead.id) },
    { id: "editar", grupo: lead.nome, rotulo: "Editar ficha", rodar: () => acoes.editar(lead.id) },
    ...FILTROS.map((f) => ({ id: "f-" + f.id, grupo: "Filtro", rotulo: f.nome, rodar: () => setFiltro(f.id) })),
    { id: "nav-mdros", grupo: "Ir para", rotulo: "MDR OS", rodar: () => acoes.navegar("mdros") },
    { id: "nav-kanban", grupo: "Ir para", rotulo: "Funil", rodar: () => acoes.navegar("kanban") },
    { id: "nav-painel", grupo: "Ir para", rotulo: "Painel", rodar: () => acoes.navegar("painel") },
    { id: "tema", grupo: "Tela", rotulo: acoes.tema === "light" ? "Modo escuro" : "Modo claro", rodar: acoes.alternarTema },
    { id: "eventos", grupo: "Tela", rotulo: eventosCrm ? "Esconder eventos do CRM" : "Mostrar eventos do CRM", dica: "E", rodar: () => setEventosCrm(!eventosCrm) },
    { id: "atalhos", grupo: "Tela", rotulo: "Atalhos de teclado", dica: "?", rodar: () => setAjuda(true) },
    { id: "reiniciar", grupo: "Demonstração", rotulo: "Reiniciar demonstração", rodar: acoes.reiniciar },
    ...I.ordenar(leads, "prioridade", agora).map((l) => ({
      id: "abrir-" + l.id,
      grupo: "Abrir conversa",
      rotulo: `${l.nome}, ${l.especialidade.toLowerCase()}`,
      rodar: () => setSelected(l.id),
    })),
  ];

  return (
    <div className={`cv ${copiloto ? "" : "no-cop"}`} data-testid="tela-conversas">
      <section className="cv-list" aria-label="Lista de conversas">
        <header className="cv-lh">
          <div className="cv-lh-top">
            <h1>Conversas</h1>
            <span className="cv-demo">Dados fictícios</span>
          </div>
          <label className="cv-search">
            <Search />
            <input
              ref={buscaRef}
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              onKeyDown={(e) => e.key === "Escape" && (e.target as HTMLInputElement).blur()}
              placeholder="Buscar lead ou especialidade"
              aria-label="Buscar conversa"
            />
            <button className="cv-kbd-btn" onClick={() => setPaleta(true)} title="Paleta de comandos">
              <Kbd>⌘K</Kbd>
            </button>
          </label>
          <div className="cv-chips" role="tablist" aria-label="Filtros">
            {FILTROS.filter((f) => f.id !== "todos").map((f) => (
              <button
                key={f.id}
                role="tab"
                aria-selected={filtro === f.id}
                className={`cv-chip ${f.id} ${contagem[f.id] ? "has" : ""} ${filtro === f.id ? "on" : ""}`}
                onClick={() => setFiltro(filtro === f.id ? "todos" : f.id)}
              >
                {f.icone}
                {f.nome}
                <b>{contagem[f.id]}</b>
              </button>
            ))}
          </div>
          <div className="cv-seg-row">
            {[{ id: "todas", nome: "Todas" }, ...EQUIPE.filter((s) => s.papel === "sdr").map((s) => ({ id: s.id, nome: primeiroNome(s.nome) }))].map((s) => (
              <button
                key={s.id}
                className={`cv-seg ${sdr === s.id ? "on" : ""}`}
                aria-pressed={sdr === s.id}
                onClick={() => setSdr(s.id)}
              >
                {s.nome}
              </button>
            ))}
            <button
              className="cv-sort"
              onClick={() => setOrdem(ordem === "prioridade" ? "recentes" : "prioridade")}
              title="Trocar ordenação"
            >
              <ArrowUpDown />
              {ordem === "prioridade" ? "Prioridade" : "Recentes"}
            </button>
          </div>
        </header>
        <div className="cv-rows">
          {lista.map((l) => (
            <Linha key={l.id} l={l} ativo={l.id === lead.id} onClick={() => setSelected(l.id)} agora={agora} />
          ))}
          {!lista.length && (
            <div className="cv-empty">
              <Check />
              Nenhuma conversa neste recorte.
              <button className="btn subtle" onClick={() => { setBusca(""); setSdr("todas"); setFiltro("todos"); }}>Limpar filtros da conversa</button>
            </div>
          )}
        </div>
        <footer className="cv-lf">
          <button onClick={() => setAjuda(true)}>
            <Keyboard /> Atalhos <Kbd>?</Kbd>
          </button>
          <span>
            {lista.length} de {leads.length}
          </span>
        </footer>
      </section>
      <div className="cv-chat-workspace">
      {!lista.some(l => l.id === lead.id) && <div className="conversation-scope" role="status">A conversa aberta está fora do filtro da lista. <button className="text-button" onClick={() => { setBusca(""); setSdr("todas"); setFiltro("todos"); }}>Mostrar todos</button></div>}
      <Chat
        lead={lead}
        todos={leads}
        agora={agora}
        acoes={acoes}
        destaque={destaque?.ev || null}
        eventosCrm={eventosCrm}
        setEventosCrm={setEventosCrm}
        rascunho={rascunho}
        setRascunho={setRascunho}
        campoRef={campoRef}
        copiloto={copiloto}
        setCopiloto={setCopiloto}
        verEvidencia={(ev, chave) => setDestaque({ ev, chave })}
        scripts={scripts}
        picker={picker}
        setPicker={setPicker}
        uso={usos[lead.id] || null}
        limparUso={() => setUsos((u) => ({ ...u, [lead.id]: undefined }))}
        usarScript={usarScript}
      />
      </div>
      {copiloto && (
        <Copiloto
          lead={lead}
          agora={agora}
          acoes={acoes}
          scripts={scripts}
          usarScript={usarScript}
          playbook={playbook}
          verTrecho={verTrecho}
          usarResposta={usarResposta}
          fechar={() => setCopiloto(false)}
          ativo={destaque?.chave || null}
        />
      )}
      {paleta && <Paleta comandos={comandos} fechar={() => setPaleta(false)} />}
      {ajuda && <Atalhos fechar={() => setAjuda(false)} />}
    </div>
  );
}
