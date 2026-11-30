import { useEffect, useRef, useState } from "react";
import {
  Phone,
  PhoneMissed,
  Play,
  Pause,
  Mic,
  CalendarDays,
} from "lucide-react";
import type { Evento, Lead } from "../modelo";
import { nomeEtapa } from "../config";
import { data, Pill } from "./ui";
function Audio({ e }: { e: Evento }) {
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => setPlaying(false), 2500);
    return () => clearTimeout(t);
  }, [playing]);
  return (
    <>
      <div className={`audio-row ${playing ? "playing" : ""}`}>
        <button
          className="icon-btn"
          aria-label="Simular reprodução do áudio"
          onClick={() => setPlaying(!playing)}
        >
          {playing ? <Pause size={16} /> : <Play size={16} />}
        </button>
        <div className="audio-bars" aria-hidden="true">
          {Array.from({ length: 20 }, (_, i) => (
            <i key={i} />
          ))}
        </div>
        <small>{e.duracao ? `${e.duracao}s` : "Áudio"}</small>
      </div>
      <div className="transcript">
        <small>
          {e.tipo === "resumo_ligacao" ? "Resumo falado da SDR" : "Transcrição"}{" "}
          · áudio simulado
        </small>
        {e.transcricao_duvidosa && (
          <Pill tone="amber">Conferir transcrição</Pill>
        )}
        <p>{e.texto}</p>
      </div>
    </>
  );
}
export function Conversa({
  eventos,
  autoScroll = false,
}: {
  eventos: Evento[];
  autoScroll?: boolean;
}) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (autoScroll && end.current?.parentElement) {
      const pane = end.current.parentElement;
      pane.scrollTop = pane.scrollHeight;
    }
  }, [eventos.length, autoScroll]);
  const visiveis = eventos.filter((e) =>
    [
      "mensagem",
      "audio",
      "ligacao",
      "resumo_ligacao",
      "agenda",
      "marcar_call",
      "pagamento",
      "opt_out",
    ].includes(e.tipo),
  );
  return (
    <div className="pane-content chat" data-testid="conversa">
      {!visiveis.length && (
        <div className="empty">A conversa começa no primeiro contato.</div>
      )}
      {visiveis.map((e) =>
        e.tipo === "ligacao" ? (
          <div className="chat-event" key={e.id}>
            {e.atendida ? <Phone /> : <PhoneMissed />}
            <b>{e.atendida ? "Ligação atendida" : "Ligação não atendida"}</b>
            <br />
            {e.autor.nome} · {e.duracao || 0}s · {data(e.em)}
            <p>{e.texto}</p>
          </div>
        ) : ["agenda", "marcar_call", "pagamento", "opt_out"].includes(
            e.tipo,
          ) ? (
          <div className="chat-event" key={e.id}>
            <CalendarDays />
            {e.texto}
            <br />
            <small>{data(e.em)}</small>
          </div>
        ) : (
          <div
            className={`bubble ${e.autor.papel === "sdr" ? "out" : ""}`}
            key={e.id}
          >
            <div className="bubble-author">
              {e.autor.nome}
              {e.tipo === "resumo_ligacao" ? " · nota interna" : ""}
            </div>
            {["audio", "resumo_ligacao"].includes(e.tipo) ? (
              <Audio e={e} />
            ) : (
              <p>{e.texto}</p>
            )}
            <div className="bubble-time">{data(e.em)}</div>
          </div>
        ),
      )}
      <div ref={end} />
    </div>
  );
}
const titulos: Record<string, string> = {
  entrada: "Lead recebido",
  mensagem: "Mensagem",
  audio: "Áudio transcrito",
  ligacao: "Ligação",
  resumo_ligacao: "Resumo da ligação",
  bant: "Formulário BANT",
  analise: "Análise da conversa",
  aceitar_sugestao: "Sugestão aceita",
  rejeitar_sugestao: "Sugestão recusada",
  mover_sdr: "Movimento manual",
  agenda: "Agendamento",
  marcar_call: "Call marcada pela SDR",
  pagamento: "Pagamento registrado",
  cadencia: "Cadência concluída",
  opt_out: "Contato bloqueado",
  edicao_sdr: "Campo editado",
  requalificacao: "Requalificação registrada",
  troca_sdr: "Troca de SDR",
  plantao: "Plantão",
  sinal: "Sinal",
  indicacao: "Pedido de indicação",
};
export function LinhaTempo({ lead }: { lead: Lead }) {
  return (
    <div className="pane-content">
      {[...lead.eventos].reverse().map((e) => {
        const mov = lead.historico.find((h) => h.evento_id === e.id);
        return (
          <div className={`timeline-row ${mov ? "movement" : ""}`} key={e.id}>
            <time>{data(e.em)}</time>
            <b>{titulos[e.tipo]}</b>
            <p>
              {e.canal} ·{" "}
              {e.direcao === "saida"
                ? "saída"
                : e.direcao === "entrada"
                  ? "entrada"
                  : "interno"}
              <br />
              {e.autor.nome}
            </p>
            {mov && (
              <>
                <Pill tone="green">
                  {mov.de ? nomeEtapa(mov.de) + " → " : ""}
                  {nomeEtapa(mov.para)}
                </Pill>
                <p>
                  {mov.ator === "ia_aceita"
                    ? "IA aceita pela SDR"
                    : mov.ator === "sistema"
                      ? "Sistema"
                      : "SDR"}{" "}
                  · {mov.motivo}
                </p>
              </>
            )}
            {!mov && e.tipo === "edicao_sdr" && (
              <p>{e.payload?.campo} · editado pela SDR</p>
            )}
          </div>
        );
      })}
    </div>
  );
}
