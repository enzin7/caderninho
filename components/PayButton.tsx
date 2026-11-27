"use client";

import { useState, useTransition } from "react";
import { markPaid } from "@/app/actions";
import { brl, METHODS, type Method } from "@/lib/format";
import { OFFLINE_MSG, toast, toastResult, type ActionResult } from "@/lib/action";

/** Botão "Recebi": abre a folha para escolher como o cliente pagou e quita tudo que está em aberto. */
export default function PayButton({
  customerId,
  name,
  total,
  className = "btn-ghost w-full",
  children = "Recebi",
}: {
  customerId: number;
  name: string;
  total: number;
  className?: string;
  children?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();

  function pay(method: Method) {
    const fd = new FormData();
    fd.set("customerId", String(customerId));
    fd.set("method", method);
    start(async () => {
      let r: ActionResult;
      try {
        r = await markPaid(fd);
      } catch {
        toast(OFFLINE_MSG, "error");
        return; // deixa aberto para tentar de novo
      }
      toastResult(r);
      if (r.ok) setOpen(false);
    });
  }

  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        {children}
      </button>
      {open && (
        <div className="fixed inset-0 z-30 flex items-end bg-ink/40" onClick={() => !pending && setOpen(false)}>
          <div
            role="dialog"
            aria-label={`Registrar pagamento de ${name}`}
            className="mx-auto w-full max-w-lg space-y-4 rounded-t-3xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-ink"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-center">
              <div className="text-sm text-muted">{name} pagou</div>
              <div className="num font-display text-[34px] font-bold tracking-[-0.03em]">{brl(total)}</div>
              <div className="mt-1 text-sm text-muted">Como pagou?</div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(METHODS) as Method[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  disabled={pending}
                  onClick={() => pay(m)}
                  className="h-14 rounded-[14px] border-[1.5px] border-line text-[15px] font-semibold active:border-ink disabled:opacity-50"
                >
                  {METHODS[m].label}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="w-full py-2 text-sm text-muted"
              onClick={() => setOpen(false)}
              disabled={pending}
            >
              {pending ? "Salvando..." : "Cancelar"}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
