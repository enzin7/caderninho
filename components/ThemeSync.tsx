"use client";

import { useEffect } from "react";

/**
 * Aplica/atualiza a classe `dark` no <html> no cliente.
 * - explicit "dark"/"light": não faz nada (o servidor já aplicou a classe correta).
 * - "system": acompanha matchMedia e reage a mudanças do SO.
 */
export default function ThemeSync({ theme }: { theme: string }) {
  useEffect(() => {
    if (theme !== "system") return;

    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = (dark: boolean) => document.documentElement.classList.toggle("dark", dark);

    apply(mq.matches);
    const handler = (e: MediaQueryListEvent) => apply(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, [theme]);

  return null;
}
