import { createContext, useContext, useRef, useState, type ReactNode, type SetStateAction } from "react";

const Session = createContext<Map<string, unknown> | null>(null);

/** Mantém o contexto de trabalho entre telas, apenas na memória desta demo. */
export function UiSession({ children }: { children: ReactNode }) {
  const values = useRef(new Map<string, unknown>());
  return <Session.Provider value={values.current}>{children}</Session.Provider>;
}

export function useUiState<T>(key: string, initial: T) {
  const values = useContext(Session);
  const [value, setValue] = useState<T>(() => values?.has(key) ? values.get(key) as T : initial);
  const update = (next: SetStateAction<T>) => setValue(previous => {
    const result = typeof next === "function" ? (next as (v: T) => T)(previous) : next;
    values?.set(key, result);
    return result;
  });
  return [value, update] as const;
}
