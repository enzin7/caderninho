"use client";

import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setShipping, setTheme } from "@/app/actions";
import { OFFLINE_MSG, toast, toastResult, type ActionResult } from "@/lib/action";
import { THEMES, type Theme } from "@/lib/theme";
import { Switch } from "./ProductToggle";
import { IconChevron } from "./Icons";

async function run(fn: () => Promise<ActionResult>) {
  try {
    const r = await fn();
    toastResult(r);
    return r.ok;
  } catch {
    toast(OFFLINE_MSG, "error");
    return false;
  }
}

/** "Faço envios" + (ligado) a linha "Formas, prazos e lembretes". */
export function ShippingToggle({ enabled }: { enabled: boolean }) {
  const [on, setOn] = useOptimistic(enabled);
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <>
      <div className="flex min-h-14 items-center gap-2.5 px-3.5">
        <span className="flex-1">
          <span className="block text-[15px]">Faço envios</span>
          <span className="block text-xs text-muted">Correios, transportadora, motoboy</span>
        </span>
        <Switch
          on={on}
          size="md"
          disabled={pending}
          label="Faço envios"
          onClick={() =>
            start(async () => {
              setOn(!on);
              if (await run(() => setShipping(!on))) router.refresh();
            })
          }
        />
      </div>
      {on && (
        <Link href="/config/envios" className="flex min-h-12 items-center gap-2.5 px-3.5">
          <span className="flex-1 text-[15px]">Formas, prazos e lembretes</span>
          <IconChevron size={16} className="text-on-dark" />
        </Link>
      )}
    </>
  );
}

/** Seletor Claro · Escuro · Automático: muda na hora e salva na conta. */
export function ThemePicker({ initial }: { initial: Theme }) {
  const [theme, set] = useState<Theme>(initial);
  const [, start] = useTransition();
  const router = useRouter();
  const choose = (t: Theme) => {
    set(t);
    const html = document.documentElement;
    html.classList.remove("dark", "system");
    if (t !== "light") html.classList.add(t);
    start(async () => {
      try {
        const r = await setTheme(t);
        if (r.ok) router.refresh();
        else toast(r.msg, "error");
      } catch {
        toast(OFFLINE_MSG, "error");
      }
    });
  };
  return (
    <div className="grid grid-cols-3 rounded-xl bg-segment p-1" role="radiogroup" aria-label="Aparência">
      {(Object.keys(THEMES) as Theme[]).map((t) => (
        <button
          key={t}
          type="button"
          role="radio"
          aria-checked={theme === t}
          onClick={() => choose(t)}
          className={`h-[38px] rounded-[9px] text-sm ${
            theme === t ? "bg-surface font-semibold shadow-[0_1px_2px_rgba(23,24,26,.08)]" : "font-medium text-ink-2"
          }`}
        >
          {THEMES[t]}
        </button>
      ))}
    </div>
  );
}
