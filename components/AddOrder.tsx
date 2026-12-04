"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { addSale } from "@/app/actions";
import { brl, METHODS, type Method } from "@/lib/format";
import { OFFLINE_MSG, toast, toastResult, type ActionResult } from "@/lib/action";
import { IconMinus, IconTruck } from "./Icons";

type P = { id: number; name: string; price: number };

const today = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
const dayLabel = (d: string) => {
  const [, m, dd] = d.split("-");
  return d === today() ? `hoje, ${dd}/${m}` : `${dd}/${m}`;
};

/** formas oferecidas ao lançar: fiado (padrão) ou pago na hora */
const PAY_OPTIONS: ("FIADO" | Method)[] = ["FIADO", "PIX", "DINHEIRO", "CARTAO"];
const payLabel = (m: "FIADO" | Method) => (m === "FIADO" ? "Fiado" : METHODS[m].label);

/** Grade de produtos ("toque para somar") + barra fixa do carrinho no rodapé. */
export default function AddOrder({
  customerId,
  products,
  shipping = false,
}: {
  customerId: number;
  products: P[];
  /** "Faço envios" ligado: mostra o botão de lançar com entrega */
  shipping?: boolean;
}) {
  const [cart, setCart] = useState<Record<number, number>>({});
  const [date, setDate] = useState(today);
  const [pending, start] = useTransition();
  const [pay, setPay] = useState<"FIADO" | Method>("FIADO");

  if (products.length === 0)
    return (
      <div className="card p-4 text-center text-sm text-muted">
        Nenhum produto à venda.{" "}
        <Link href="/produtos/novo" className="font-semibold text-accent underline">
          Cadastrar produto
        </Link>
      </div>
    );

  const add = (id: number, d: number) =>
    setCart((c) => {
      const q = Math.max(0, (c[id] ?? 0) + d);
      const n = { ...c };
      if (q) n[id] = q;
      else delete n[id];
      return n;
    });

  const lines = products.filter((p) => cart[p.id]);
  const total = lines.reduce((s, p) => s + p.price * cart[p.id], 0);
  const count = lines.reduce((s, p) => s + cart[p.id], 0);

  function submit() {
    start(async () => {
      let r: ActionResult;
      try {
        r = await addSale(
          customerId,
          lines.map((p) => ({ productId: p.id, quantity: cart[p.id] })),
          date,
          pay === "FIADO" ? undefined : pay,
        );
      } catch {
        toast(OFFLINE_MSG, "error");
        return;
      }
      toastResult(r);
      if (!r.ok) return; // mantém o carrinho para tentar de novo
      setCart({});
      setDate(today());
      setPay("FIADO");
    });
  }

  return (
    <section className="flex flex-col gap-3">
      <div className="mt-1 flex items-baseline justify-between">
        <h2 className="text-[15px] font-semibold">Novo pedido</h2>
        <span className="text-xs text-muted">toque para somar</span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {products.map((p) => {
          const q = cart[p.id] ?? 0;
          return (
            <div
              key={p.id}
              className={`relative flex min-h-16 rounded-[14px] border-[1.5px] bg-surface ${q ? "border-accent" : "border-line"}`}
            >
              <button
                type="button"
                onClick={() => add(p.id, 1)}
                className="flex flex-1 items-start justify-between gap-2 p-3 text-left"
                aria-label={`Somar 1 ${p.name}`}
              >
                <span className="min-w-0">
                  <span className="block text-sm leading-tight font-semibold">{p.name}</span>
                  <span className="num mt-0.5 block text-[13px] text-muted">{brl(p.price)}</span>
                </span>
                {q > 0 && (
                  <span className="num flex h-6 min-w-6 items-center justify-center rounded-full bg-accent px-1.5 text-xs font-bold text-on-accent">
                    {q}
                  </span>
                )}
              </button>
              {q > 0 && (
                <button
                  type="button"
                  onClick={() => add(p.id, -1)}
                  aria-label={`Tirar 1 ${p.name}`}
                  className="absolute right-1.5 bottom-1.5 flex h-7 w-7 items-center justify-center rounded-lg border border-line bg-surface text-muted"
                >
                  <IconMinus size={14} />
                </button>
              )}
            </div>
          );
        })}
      </div>

      <div className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-20 mx-auto flex max-w-[calc(32rem-1.5rem)] flex-col gap-2.5 rounded-[20px] border border-line bg-surface p-3.5 shadow-[0_8px_24px_rgba(23,24,26,.10)]">
        <div className="flex items-center justify-between gap-2 text-[13px] text-muted">
          <label className="num relative flex items-center gap-1">
            {count} {count === 1 ? "item" : "itens"} · <span className="underline">{dayLabel(date)}</span>
            <input
              type="date"
              aria-label="Data da venda"
              value={date}
              max={today()}
              onChange={(e) => setDate(e.target.value || today())}
              className="absolute inset-0 opacity-0"
            />
          </label>
          {count > 0 && (
            <button type="button" onClick={() => setCart({})} className="underline">
              limpar
            </button>
          )}
        </div>
        <div className="grid grid-cols-4 gap-1 rounded-xl bg-segment p-1" role="radiogroup" aria-label="Pagamento">
          {PAY_OPTIONS.map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={pay === m}
              onClick={() => setPay(m)}
              className={`h-8 rounded-[9px] text-[13px] ${
                pay === m ? "bg-surface font-semibold shadow-[0_1px_2px_rgba(23,24,26,.08)]" : "font-medium text-ink-2"
              }`}
            >
              {payLabel(m)}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          {shipping && (
            <Link
              href={
                count ? `/clientes/${customerId}/entrega?i=${lines.map((p) => `${p.id}:${cart[p.id]}`).join(",")}` : "#"
              }
              aria-disabled={!count}
              onClick={(e) => !count && e.preventDefault()}
              className={`flex h-13 shrink-0 items-center gap-1.5 rounded-[14px] border border-line bg-surface px-3.5 text-sm font-semibold ${count ? "" : "opacity-50"}`}
            >
              <IconTruck size={18} />
              Entrega
            </Link>
          )}
          <button type="button" className="btn flex-1" onClick={submit} disabled={pending || !count}>
            <span className="num">
              {pending ? "Lançando..." : `Lançar ${brl(total)}${pay === "FIADO" ? "" : ` pago no ${payLabel(pay)}`}`}
            </span>
          </button>
        </div>
      </div>
    </section>
  );
}
