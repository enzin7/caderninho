"use client";

import { useState, useTransition } from "react";
import { markPaid } from "@/app/actions";
import { brl, maskCurrency, parsePrice, METHODS, type Method } from "@/lib/format";
import { OFFLINE_MSG, toast, toastResult, type ActionResult } from "@/lib/action";

/** Botão "Recebi": abre folha para registrar quanto foi recebido e como. Suporta pagamento parcial. */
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
  const [amountDisplay, setAmountDisplay] = useState("");
  const [pending, start] = useTransition();

  const amountCents = amountDisplay ? parsePrice(amountDisplay) : 0;
  const isPartial = amountCents > 0 && amountCents < total;

  function openSheet() {
    setAmountDisplay(total > 0 ? (total / 100).toFixed(2).replace(".", ",") : "");
    setOpen(true);
  }

  function pay(method: Method) {
    if (amountCents <= 0) return;
    const fd = new FormData();
    fd.set("customerId", String(customerId));
    fd.set("method", method);
    fd.set("amount", amountDisplay);
    start(async () => {
      let r: ActionResult;
      try {
        r = await markPaid(fd);
      } catch {
        toast(OFFLINE_MSG, "error");
        return;
      }
      toastResult(r);
      if (r.ok) setOpen(false);
    });
  }

  return (
    <>
      <button type="button" className={className} onClick={openSheet}>
        {children}
      </button>
      {open && (
        <div className="fixed inset-0 z-30 flex items-end bg-black/40" onClick={() => !pending && setOpen(false)}>
          <div
            role="dialog"
            aria-label={`Registrar pagamento de ${name}`}
            className="mx-auto w-full max-w-lg space-y-4 rounded-t-3xl bg-surface p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-ink"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-col items-center gap-1">
              <div className="text-sm text-muted">Quanto recebeu de {name}?</div>
              <span className="flex items-baseline gap-1.5">
                <span className="font-display text-[22px] font-semibold text-muted">R$</span>
                <input
                  inputMode="decimal"
                  placeholder="0,00"
                  autoComplete="off"
                  value={amountDisplay}
                  onChange={(e) => setAmountDisplay(maskCurrency(e.target.value))}
                  style={{ width: `${Math.max(4, amountDisplay.length) * 0.62 + 0.2}em` }}
                  className="num max-w-[14rem] rounded-lg bg-transparent text-left font-display text-[42px] font-bold tracking-[-0.04em] outline-none placeholder:text-line"
                />
              </span>
              {isPartial && <div className="text-xs text-muted">Total em aberto: {brl(total)} · pagamento parcial</div>}
            </div>
            <div className="text-center text-sm text-muted">Como pagou?</div>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(METHODS) as Method[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  disabled={pending || amountCents <= 0}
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
