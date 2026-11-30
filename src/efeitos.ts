/**
 * Micro-interações do visual de vidro: botões magnéticos, pílulas que
 * deslizam (segmentos e abas), pílula líquida do menu, números que contam
 * e valores que piscam quando mudam. Tudo respeita movimento reduzido.
 * Autor: Pedro.
 */
import { useEffect, useLayoutEffect, type RefObject } from "react";

const reduzido = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/* ---------- Botão magnético ---------- */
const MAGNETICOS = ".btn.primary, .cv-btn.pri, .cv-send, .vd-mag";
export function useMagnetico() {
  useEffect(() => {
    if (reduzido()) return;
    let atual: HTMLElement | null = null;
    const solta = (el: HTMLElement) => {
      el.style.transform = "";
      el.style.transition = "";
    };
    const move = (e: PointerEvent) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>(MAGNETICOS);
      if (atual && atual !== el) {
        solta(atual);
        atual = null;
      }
      if (!el || (el as HTMLButtonElement).disabled) return;
      atual = el;
      const r = el.getBoundingClientRect();
      const dx = ((e.clientX - (r.left + r.width / 2)) / r.width) * 14;
      const dy = ((e.clientY - (r.top + r.height / 2)) / r.height) * 8;
      el.style.transition = "transform 160ms cubic-bezier(0.16, 1, 0.3, 1)";
      el.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
    };
    const sai = (e: PointerEvent) => {
      if (atual && !atual.contains(e.relatedTarget as Node)) {
        atual.style.transition = "transform 620ms cubic-bezier(0.34, 1.56, 0.64, 1)";
        atual.style.transform = "";
        atual = null;
      }
    };
    document.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerout", sai, { passive: true });
    return () => {
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerout", sai);
    };
  }, []);
}

/* ---------- Pílulas que deslizam ---------- */
const DESLIZANTES = ".sc-seg, .cv-seg-row, .tabbar, .activity-switch";
const ATIVO = ':scope > :is(.on, .active, [aria-checked="true"], [aria-selected="true"], [aria-pressed="true"])';
function posicionar(c: HTMLElement) {
  // Não escrever a mesma classe repetidamente: o observador também escuta classes.
  if (!c.classList.contains("vd-desliza")) c.classList.add("vd-desliza");
  let thumb = c.querySelector<HTMLElement>(":scope > .vd-thumb");
  if (!thumb) {
    thumb = document.createElement("span");
    thumb.className = "vd-thumb";
    thumb.setAttribute("aria-hidden", "true");
    c.appendChild(thumb);
  }
  const a = c.querySelector<HTMLElement>(ATIVO);
  if (!a) {
    thumb.style.opacity = "0";
    return;
  }
  thumb.style.opacity = "1";
  c.style.setProperty("--vd-x", `${a.offsetLeft}px`);
  c.style.setProperty("--vd-y", `${a.offsetTop}px`);
  c.style.setProperty("--vd-w", `${a.offsetWidth}px`);
  c.style.setProperty("--vd-h", `${a.offsetHeight}px`);
}
export function useDeslizantes() {
  useEffect(() => {
    let pendente = 0;
    const tudo = () => {
      cancelAnimationFrame(pendente);
      pendente = requestAnimationFrame(() => document.querySelectorAll<HTMLElement>(DESLIZANTES).forEach(posicionar));
    };
    tudo();
    const obs = new MutationObserver(tudo);
    obs.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["class", "aria-checked", "aria-selected", "aria-pressed"] });
    window.addEventListener("resize", tudo);
    document.fonts?.ready.then(tudo);
    return () => {
      obs.disconnect();
      window.removeEventListener("resize", tudo);
      cancelAnimationFrame(pendente);
    };
  }, []);
}

/* ---------- Pílula líquida do menu ---------- */
export function usePilulaMenu(nav: RefObject<HTMLElement>, pill: RefObject<HTMLElement>, chave: string, recolhido: boolean) {
  useLayoutEffect(() => {
    const n = nav.current,
      p = pill.current;
    if (!n || !p) return;
    const ativo = n.querySelector<HTMLElement>("button.active");
    if (!ativo) {
      p.style.opacity = "0";
      return;
    }
    // Largura e posição horizontal vêm do CSS (left e right 0); aqui só a altura.
    const top = ativo.offsetTop,
      h = ativo.offsetHeight;
    const antes = p.dataset.top ? Number(p.dataset.top) : null;
    p.getAnimations().forEach((a) => a.cancel());
    p.style.opacity = "1";
    if (reduzido()) {
      p.style.top = `${top}px`;
      p.style.height = `${h}px`;
    } else if (antes === null) {
      p.style.top = `${top}px`;
      p.style.height = `${h}px`;
      p.animate([{ opacity: 0, transform: "scale(0.92)" }, { opacity: 1, transform: "scale(1)" }], {
        duration: 440,
        delay: 180,
        easing: "cubic-bezier(0.16, 1, 0.3, 1)",
        fill: "both",
      });
    } else if (antes !== top) {
      // Estica até o destino como líquido e depois se recolhe.
      const de = antes,
        para = top;
      const cima = Math.min(de, para),
        alto = Math.abs(para - de) + h;
      p.animate(
        [
          { top: `${de}px`, height: `${h}px`, borderRadius: "14px" },
          { top: `${cima}px`, height: `${alto}px`, borderRadius: "22px", offset: 0.45 },
          { top: `${para}px`, height: `${h}px`, borderRadius: "14px" },
        ],
        { duration: 420, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
      );
      p.style.top = `${para}px`;
      p.style.height = `${h}px`;
      p.style.opacity = "1";
    }
    p.dataset.top = String(top);
  }, [chave, recolhido, nav, pill]);
}

/* ---------- Números que contam e piscam ---------- */
const CONTAVEIS = ".summary-line strong, .pp-feito b, .activity-total strong, .funnel-step strong, .rs td.numeric, .counter, .cv-chip b";
const RE_NUM = /-?\d{1,3}(?:\.\d{3})+(?:,\d+)?|-?\d+(?:,\d+)?/;
const animando = new WeakSet<Node>();
const formatar = (v: number, modelo: string) => {
  const dec = modelo.includes(",") ? modelo.split(",")[1].length : 0;
  const agrupa = /\d\.\d{3}/.test(modelo) || Math.abs(v) >= 10000;
  return v.toLocaleString("pt-BR", { minimumFractionDigits: dec, maximumFractionDigits: dec, useGrouping: agrupa });
};
function contar(no: Text, atraso: number) {
  const original = no.nodeValue || "";
  const m = original.match(RE_NUM);
  if (!m) return;
  const alvo = Number(m[0].replace(/\./g, "").replace(",", "."));
  if (!Number.isFinite(alvo) || alvo === 0) return;
  const inicio = Math.abs(alvo) >= 100 ? alvo * 0.55 : 0;
  const dur = 700;
  const t0 = performance.now() + atraso;
  animando.add(no);
  let escrito = original;
  const passo = (t: number) => {
    // Uma ação pode alterar o valor durante a entrada: o dado novo sempre prevalece.
    if (!no.isConnected || no.nodeValue !== escrito) { animando.delete(no); return; }
    const k = Math.min(1, Math.max(0, (t - t0) / dur));
    const e = 1 - Math.pow(2, -10 * k); // desacelera forte no fim
    if (k >= 1) {
      no.nodeValue = original;
      animando.delete(no);
      return;
    }
    const v = inicio + (alvo - inicio) * e;
    escrito = original.replace(m[0], formatar(Math.abs(alvo) < 100 && !m[0].includes(",") ? Math.round(v) : v, m[0]));
    no.nodeValue = escrito;
    requestAnimationFrame(passo);
  };
  requestAnimationFrame(passo);
}
/** Conta os números da tela quando ela entra. */
export function useContagem(chave: string, atraso = 300) {
  useEffect(() => {
    if (reduzido()) return;
    const t = setTimeout(() => {
      document.querySelectorAll<HTMLElement>(`.main :is(${CONTAVEIS})`).forEach((el, i) => {
        const nos = [...el.childNodes].filter((n): n is Text => n.nodeType === 3 && RE_NUM.test(n.nodeValue || ""));
        if (nos.length === 1) contar(nos[0], Math.min(i, 8) * 40);
      });
    }, atraso);
    return () => clearTimeout(t);
  }, [chave, atraso]);
}
/** Valor que muda depois da entrada pisca em menta. */
export function useFlash() {
  useEffect(() => {
    if (reduzido()) return;
    const obs = new MutationObserver((ms) => {
      for (const m of ms) {
        const no = m.target;
        if (animando.has(no)) continue;
        const el = no.parentElement;
        if (!el || !el.matches(CONTAVEIS)) continue;
        el.classList.remove("vd-flash");
        void el.offsetWidth;
        el.classList.add("vd-flash");
      }
    });
    obs.observe(document.body, { subtree: true, characterData: true });
    return () => obs.disconnect();
  }, []);
}
