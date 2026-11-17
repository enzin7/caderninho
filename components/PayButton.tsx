"use client";

import { useState, useTransition } from "react";
import { markPaid } from "@/app/actions";
import { brl, METHODS, type Method } from "@/lib/format";
import { OFFLINE_MSG, toast, toastResult, type ActionResult } from "@/lib/action";

export default function PayButton({
  customerId,
  name,
  total,
  className = "btn w-full",
}: {
  customerId: number;
  name: string;
  total: number;
  className?: string;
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
        ✓ Pago
      </button>
      {open && (
        <div className="fixed inset-0 z-30 flex items-end bg-black/40" onClick={() => !pending && setOpen(false)}>
          <div
            className="mx-auto w-full max-w-lg space-y-4 rounded-t-3xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-center">
              <div className="text-sm text-stone-500">{name} pagou</div>
              <div className="text-3xl font-bold">{brl(total)}</div>
              <div className="mt-1 text-sm text-stone-500">Como pagou?</div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(METHODS) as Method[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  disabled={pending}
                  onClick={() => pay(m)}
                  className="flex flex-col items-center gap-1 rounded-2xl border-2 border-stone-200 py-4 font-semibold active:border-choco active:bg-amber-50 disabled:opacity-50"
                >
                  <span className="text-2xl">{METHODS[m].icon}</span>
                  {METHODS[m].label}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="w-full py-2 text-stone-500"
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
