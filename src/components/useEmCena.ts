import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "./useReducedMotion";

/** Revela uma única vez ao entrar na área visível. A leitura não depende da animação. */
export function useEmCena<T extends HTMLElement>(contexto?: unknown) {
  const ref = useRef<T>(null);
  const reduzido = useReducedMotion();
  const [entrou, setEntrou] = useState(false);
  useEffect(() => {
    if (reduzido || typeof IntersectionObserver === "undefined") { setEntrou(true); return; }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setEntrou(true); observer.disconnect(); }
    }, { threshold: .12 });
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, [reduzido, contexto]);
  return { ref, entrou: entrou || reduzido, reduzido };
}
