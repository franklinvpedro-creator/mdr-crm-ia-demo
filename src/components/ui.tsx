import type { ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X, Search } from "lucide-react";
import { EQUIPE, ORIGENS, ETAPAS, SAIDAS, REGUA } from "../config";
import { filtrosIniciais, inicioPeriodo, nomePeriodo, type Filtros } from "../regras/metricas";
export const data = (s: string | null, full = false) =>
  s
    ? new Date(s).toLocaleString("pt-BR", {
        timeZone: "America/Fortaleza",
        day: "2-digit",
        month: "2-digit",
        ...(full ? { year: "numeric" as const } : {}),
        hour: "2-digit",
        minute: "2-digit",
      })
    : "Não colhido";
export const pct = (v: number | null) =>
  v === null ? "N/D" : `${Math.round(v)}%`;
export const moeda = (v: number) =>
  v.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0,
  });
export const tempo = (horas: number | null) =>
  horas === null
    ? "N/D"
    : horas < 1
      ? `${Math.round(horas * 60)} min`
      : horas < 24
        ? `${Math.round(horas)} h`
        : `${Math.floor(horas / 24)} d`;
export function Pill({
  children,
  tone = "",
}: {
  children: ReactNode;
  tone?: string;
}) {
  return <span className={`pill ${tone}`}>{children}</span>;
}
export function Modal({
  title,
  description,
  children,
  onClose,
  wide = false,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className={`dialog ${wide ? "wide" : ""}`}>
          <Dialog.Title asChild>
            <h2>{title}</h2>
          </Dialog.Title>
          <Dialog.Description className="dialog-description">
            {description || "Alteração local, registrada pela SDR responsável."}
          </Dialog.Description>
          <Dialog.Close className="icon-btn dialog-close" aria-label="Fechar">
            <X size={18} />
          </Dialog.Close>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export function Quote({ text }: { text?: string }) {
  return text ? (
    <details className="quote">
      <summary>Ver trecho da conversa</summary>
      <blockquote>“{text}”</blockquote>
    </details>
  ) : null;
}
export function Filters({
  value,
  onChange,
  search = false,
  count,
  total,
}: {
  value: Filtros;
  onChange: (f: Filtros) => void;
  search?: boolean;
  count?: number;
  total?: number;
}) {
  const ativos = [
    value.sdr !== "todos" && { key: "sdr", text: EQUIPE.find(x => x.id === value.sdr)?.nome || value.sdr, reset: "todos" },
    value.origem !== "todas" && { key: "origem", text: value.origem, reset: "todas" },
    value.funil !== "todos" && { key: "funil", text: value.funil === "principal" ? "Mentoria" : "Reativação", reset: "todos" },
    value.etapa && value.etapa !== "todas" && { key: "etapa", text: [...ETAPAS, ...SAIDAS].find(x => x.id === value.etapa)?.nome || value.etapa, reset: "todas" },
    value.busca?.trim() && { key: "busca", text: `Busca: ${value.busca}`, reset: "" },
    value.periodo !== "30dias" && { key: "periodo", text: nomePeriodo(value.periodo), reset: "30dias" },
  ].filter((x): x is {key: string; text: string; reset: string} => Boolean(x));
  const formatDay = (s: string) => new Date(s).toLocaleDateString("pt-BR", { timeZone: "America/Fortaleza", day: "2-digit", month: "2-digit" });
  return (
    <section className="filter-workspace" aria-label="Filtros do recorte">
    <div className="toolbar">
      <label>
        SDR
        <select
          aria-label="Filtrar SDR"
          value={value.sdr}
          onChange={(e) => onChange({ ...value, sdr: e.target.value })}
        >
          <option value="todos">Todas as SDRs</option>
          {EQUIPE.filter((x) => x.papel === "sdr").map((x) => (
            <option key={x.id} value={x.id}>
              {x.nome}
            </option>
          ))}
        </select>
      </label>
      <label>
        Origem
        <select
          aria-label="Filtrar origem"
          value={value.origem}
          onChange={(e) => onChange({ ...value, origem: e.target.value })}
        >
          <option value="todas">Todas as origens</option>
          {ORIGENS.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
      <label>
        Período de entrada
        <select
          aria-label="Filtrar período"
          value={value.periodo}
          onChange={(e) =>
            onChange({
              ...value,
              periodo: e.target.value as Filtros["periodo"],
            })
          }
        >
          <option value="30dias">Últimos 30 dias</option>
          <option value="hoje">Hoje</option>
          <option value="7dias">Últimos 7 dias</option>
          <option value="semana">Esta semana</option>
        </select>
      </label>
      <label>
        Funil
        <select
          aria-label="Filtrar funil"
          value={value.funil}
          onChange={(e) => onChange({ ...value, funil: e.target.value })}
        >
          <option value="todos">Todos os funis</option>
          <option value="principal">Mentoria</option>
          <option value="reativacao">Reativação</option>
        </select>
      </label>
      <label>
        Etapa atual
        <select aria-label="Filtrar etapa" value={value.etapa || "todas"} onChange={e => onChange({ ...value, etapa: e.target.value })}>
          <option value="todas">Todas as etapas</option>
          {[...ETAPAS, ...SAIDAS].map(x => <option key={x.id} value={x.id}>{x.nome}</option>)}
        </select>
      </label>
      {search && (
        <label className="search">
          Buscar lead
          <div>
            <Search size={15} />
            <input
              aria-label="Buscar lead"
              type="text"
              inputMode="search"
              placeholder="Nome, ID, cidade ou especialidade"
              value={value.busca || ""}
              onChange={(e) => onChange({ ...value, busca: e.target.value })}
              onKeyDown={e => e.key === "Escape" && onChange({ ...value, busca: "" })}
            />
          </div>
        </label>
      )}
    </div>
    <div className="filter-context" role="status" aria-live="polite">
      <span>{count !== undefined && <><b>{count}</b>{total !== undefined ? ` de ${total}` : ""} leads · </>}Entrada de {formatDay(inicioPeriodo(REGUA.agora, value.periodo))} a {formatDay(REGUA.agora)} · relógio da demo</span>
      <button
        className="btn subtle"
        disabled={!ativos.length}
        onClick={() => onChange({ ...filtrosIniciais })}
      >
        Limpar
      </button>
      {ativos.length > 0 && <div className="filter-chips" aria-label="Filtros ativos">{ativos.map(x => <button key={x.key} type="button" aria-label={`Remover filtro ${x.text}`} onClick={() => onChange({ ...value, [x.key]: x.reset } as Filtros)}>{x.text}<X size={12} aria-hidden="true" /></button>)}</div>}
    </div>
    </section>
  );
}
