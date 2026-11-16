"use client";

import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
import type { Bill } from "@/lib/billing";
import { brl } from "@/lib/format";
import { brtNow } from "@/lib/month";
import PayButton from "./PayButton";
import SendBill from "./SendBill";

// por mês, no fuso de Brasília
const monthKey = () => "bf_sent_" + brtNow().toISOString().slice(0, 7);
const EVENT = "bf_sent_change";

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVENT, cb);
  };
}

function read() {
  try {
    return localStorage.getItem(monthKey()) ?? "{}";
  } catch {
    return "{}";
  }
}

function write(value: Record<string, boolean> | null) {
  try {
    if (value) localStorage.setItem(monthKey(), JSON.stringify(value));
    else localStorage.removeItem(monthKey());
  } catch {}
  window.dispatchEvent(new Event(EVENT));
}

export default function ChargeAll({ bills }: { bills: Bill[] }) {
  const raw = useSyncExternalStore(subscribe, read, () => "{}");
  const sent = useMemo<Record<string, boolean>>(() => {
    try {
      return JSON.parse(raw);
    } catch {
      return {};
    }
  }, [raw]);
  const [preview, setPreview] = useState<number | null>(null);

  function mark(id: number) {
    write({ ...sent, [id]: true });
  }

  const next = bills.find((b) => !sent[b.id]);
  const done = bills.filter((b) => sent[b.id]).length;

  return (
    <div className="space-y-3">
      {next ? (
        <>
          <SendBill
            waUrl={next.waUrl}
            pix={next.pix}
            onSent={() => mark(next.id)}
            className="btn-wa w-full py-4 text-lg"
          >
            Enviar próximo: {next.name.split(" ")[0]} ({done + 1}/{bills.length})
          </SendBill>
          {next.pix && (
            <p className="text-center text-xs text-stone-500">
              O código PIX já fica copiado: no WhatsApp, envie a cobrança e depois cole e envie o código.
            </p>
          )}
        </>
      ) : (
        <div className="card text-center text-sm text-green-700">✓ Todas as cobranças enviadas este mês</div>
      )}
      {done > 0 && (
        <button className="w-full text-xs text-stone-400 underline" onClick={() => write(null)}>
          Reiniciar marcações de envio
        </button>
      )}

      {bills.map((b) => (
        <div key={b.id} className="card space-y-3">
          <div className="flex items-start justify-between">
            <Link href={`/clientes/${b.id}`}>
              <div className="font-semibold">
                {b.name} {sent[b.id] && <span className="text-xs text-green-600">✓ enviado</span>}
              </div>
              <div className="text-xs text-stone-400">{b.count} pedido(s)</div>
            </Link>
            <span className="text-lg font-bold">{brl(b.total)}</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <button className="btn-ghost px-2 text-sm" onClick={() => setPreview(preview === b.id ? null : b.id)}>
              Ver msg
            </button>
            <SendBill waUrl={b.waUrl} pix={b.pix} onSent={() => mark(b.id)} className="btn-wa px-2 text-sm">
              Enviar
            </SendBill>
            <PayButton customerId={b.id} name={b.name} total={b.total} className="btn w-full px-2 text-sm" />
          </div>
          {preview === b.id && (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-stone-500">1ª mensagem</div>
              <pre className="whitespace-pre-wrap break-all rounded-xl bg-stone-100 p-3 text-xs">{b.message}</pre>
              {b.pix && (
                <>
                  <div className="text-xs font-semibold text-stone-500">2ª mensagem (copiada ao enviar)</div>
                  <pre className="whitespace-pre-wrap break-all rounded-xl bg-stone-100 p-3 text-xs">{b.pix}</pre>
                </>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
