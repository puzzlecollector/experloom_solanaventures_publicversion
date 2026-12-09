import { createContext, useCallback, useContext, useState } from "react";
import type { ReactNode } from "react";

type T = { id: number; kind: "ok" | "err" | "info"; text: string; href?: string };
const Ctx = createContext<(kind: T["kind"], text: string, href?: string) => void>(() => {});
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<T[]>([]);
  const push = useCallback((kind: T["kind"], text: string, href?: string) => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x, { id, kind, text, href }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), kind === "err" ? 9000 : 6000);
  }, []);
  return (
    <Ctx.Provider value={push}>
      {children}
      <div className="toasts">
        {items.map((t) => (
          <div key={t.id} className={`toast toast-${t.kind}`}>
            <span>{t.text}</span>
            {t.href && (
              <a href={t.href} target="_blank" rel="noreferrer">
                View tx ↗
              </a>
            )}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
