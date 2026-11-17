"use client";

import { useEffect, useState } from "react";
import { TOAST_EVENT, type ToastDetail, type ToastKind } from "@/lib/action";

type T = ToastDetail & { id: number };

const STYLE: Record<ToastKind, { box: string; icon: string }> = {
  success: { box: "bg-green-700 text-white", icon: "✓" },
  error: { box: "bg-red-700 text-white", icon: "✕" },
  warning: { box: "bg-amber-400 text-stone-900", icon: "!" },
  info: { box: "bg-choco text-white", icon: "i" },
};

let seq = 0;

/** Avisos no topo da tela; some sozinho (erro fica mais tempo) ou ao tocar. */
export default function Toaster() {
  const [list, setList] = useState<T[]>([]);

  useEffect(() => {
    const on = (e: Event) => {
      const t = { ...(e as CustomEvent<ToastDetail>).detail, id: ++seq };
      setList((l) => [...l.slice(-2), t]);
      setTimeout(() => setList((l) => l.filter((x) => x.id !== t.id)), t.kind === "error" ? 7000 : 3500);
    };
    window.addEventListener(TOAST_EVENT, on);
    return () => window.removeEventListener(TOAST_EVENT, on);
  }, []);

  return (
    <div className="pointer-events-none fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-50 mx-auto flex max-w-lg flex-col gap-2 px-4">
      {list.map((t) => (
        <button
          key={t.id}
          type="button"
          role={t.kind === "error" ? "alert" : "status"}
          onClick={() => setList((l) => l.filter((x) => x.id !== t.id))}
          className={`pointer-events-auto flex items-start gap-2 rounded-2xl px-4 py-3 text-left text-sm font-medium shadow-lg ${STYLE[t.kind].box}`}
        >
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/25 text-xs font-bold">
            {STYLE[t.kind].icon}
          </span>
          <span>{t.msg}</span>
        </button>
      ))}
    </div>
  );
}
