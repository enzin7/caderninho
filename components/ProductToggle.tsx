"use client";

import { useOptimistic, useTransition } from "react";
import { toggleProduct } from "@/app/actions";
import { OFFLINE_MSG, toast, toastResult, type ActionResult } from "@/lib/action";

/** Interruptor da lista de produtos: ativa/desativa na hora (desfaz se der erro). */
export default function ProductToggle({ id, name, active }: { id: number; name: string; active: boolean }) {
  const [on, setOn] = useOptimistic(active);
  const [pending, start] = useTransition();
  return (
    <Switch
      on={on}
      disabled={pending}
      label={on ? `Desativar ${name}` : `Ativar ${name}`}
      onClick={() =>
        start(async () => {
          setOn(!on);
          const fd = new FormData();
          fd.set("id", String(id));
          let r: ActionResult;
          try {
            r = await toggleProduct(fd);
          } catch {
            toast(OFFLINE_MSG, "error");
            return;
          }
          toastResult(r);
        })
      }
    />
  );
}

export function Switch({
  on,
  onClick,
  label,
  disabled,
  size = "sm",
}: {
  on: boolean;
  onClick: () => void;
  label: string;
  disabled?: boolean;
  size?: "sm" | "md";
}) {
  const md = size === "md";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={`flex shrink-0 rounded-full p-[3px] transition-colors ${md ? "h-7 w-12" : "h-[26px] w-11"} ${
        on ? "justify-end bg-accent" : "justify-start bg-[#c9c8c2]"
      }`}
    >
      <span
        className={`rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,.2)] ${md ? "h-[22px] w-[22px]" : "h-5 w-5"}`}
      />
    </button>
  );
}
