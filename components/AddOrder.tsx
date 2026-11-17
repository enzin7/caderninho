"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { addSale } from "@/app/actions";
import { brl, METHODS, type Method } from "@/lib/format";

type P = { id: number; name: string; price: number };

const today = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);

/** formas oferecidas ao lançar: fiado (padrão) ou pago na hora */
const PAY_OPTIONS: ("FIADO" | Method)[] = ["FIADO", "DINHEIRO", "PIX", "CARTAO"];
const payLabel = (m: "FIADO" | Method) => (m === "FIADO" ? { icon: "📝", label: "Fiado" } : METHODS[m]);

export default function AddOrder({ customerId, products }: { customerId: number; products: P[] }) {
  const [cart, setCart] = useState<Record<number, number>>({});
  const [date, setDate] = useState(today);
  const [pending, start] = useTransition();
  const [flash, setFlash] = useState("");
  const [pay, setPay] = useState<"FIADO" | Method>("FIADO");

  if (products.length === 0)
    return (
      <div className="card text-center text-sm text-stone-500">
        Nenhum produto ativo.{" "}
        <Link href="/produtos" className="font-semibold underline">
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
      await addSale(
        customerId,
        lines.map((p) => ({ productId: p.id, quantity: cart[p.id] })),
        date,
        pay === "FIADO" ? undefined : pay,
      );
      setFlash(
        pay === "FIADO"
          ? `Pedido de ${brl(total)} lançado no fiado`
          : `Venda de ${brl(total)} lançada, paga em ${METHODS[pay].label}`,
      );
      setTimeout(() => setFlash(""), 3000);
      setCart({});
      setDate(today());
      setPay("FIADO");
    });
  }

  return (
    <section className="card space-y-3">
      <h2 className="font-bold">Novo pedido</h2>
      <p className="-mt-2 text-xs text-stone-400">Toque nos produtos para adicionar</p>

      <div className="grid grid-cols-2 gap-2">
        {products.map((p) => {
          const q = cart[p.id] ?? 0;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => add(p.id, 1)}
              className={`relative rounded-xl border-2 p-3 text-left ${q ? "border-choco bg-amber-50" : "border-stone-200 bg-white"}`}
            >
              {q > 0 && (
                <span className="absolute -top-2 -right-2 flex h-7 w-7 items-center justify-center rounded-full bg-choco text-sm font-bold text-white">
                  {q}
                </span>
              )}
              <div className="font-semibold leading-tight">{p.name}</div>
              <div className="text-sm text-stone-500">{brl(p.price)}</div>
            </button>
          );
        })}
      </div>

      {lines.length > 0 && (
        <div className="space-y-2 rounded-xl bg-stone-50 p-3">
          {lines.map((p) => (
            <div key={p.id} className="flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium">{p.name}</div>
                <div className="text-xs text-stone-400">{brl(p.price * cart[p.id])}</div>
              </div>
              <div className="flex items-center rounded-lg border border-stone-300 bg-white">
                <button type="button" className="px-3 py-1.5 text-lg" onClick={() => add(p.id, -1)}>
                  −
                </button>
                <span className="w-7 text-center font-bold">{cart[p.id]}</span>
                <button type="button" className="px-3 py-1.5 text-lg" onClick={() => add(p.id, 1)}>
                  +
                </button>
              </div>
            </div>
          ))}
          <div className="flex items-center justify-between border-t border-stone-200 pt-2">
            <label className="flex items-center gap-2 text-xs text-stone-500">
              Data
              <input
                type="date"
                value={date}
                max={today()}
                onChange={(e) => setDate(e.target.value)}
                className="rounded-lg border border-stone-300 bg-white px-2 py-1 text-sm"
              />
            </label>
            <span className="text-sm text-stone-500">{count} item(s)</span>
          </div>
          <fieldset className="border-t border-stone-200 pt-2">
            <legend className="sr-only">Pagamento</legend>
            <div className="mb-1 text-xs text-stone-500">Pagamento</div>
            <div className="grid grid-cols-4 gap-1.5">
              {PAY_OPTIONS.map((m) => {
                const o = payLabel(m);
                const on = pay === m;
                return (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setPay(m)}
                    className={`flex min-h-12 flex-col items-center justify-center rounded-lg border-2 px-0.5 py-1 text-[11px] leading-tight font-semibold ${
                      on ? "border-choco bg-amber-50" : "border-stone-200 bg-white text-stone-500"
                    }`}
                  >
                    <span className="text-base leading-none">{o.icon}</span>
                    {o.label}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <div className="flex gap-2">
            <button type="button" className="btn-ghost" onClick={() => setCart({})}>
              Limpar
            </button>
            <button type="button" className="btn flex-1" onClick={submit} disabled={pending}>
              {pending ? "..." : pay === "FIADO" ? `Lançar ${brl(total)}` : `Lançar ${brl(total)} pago`}
            </button>
          </div>
        </div>
      )}
      {flash && <p className="text-center text-sm font-medium text-green-700">✓ {flash}</p>}
    </section>
  );
}
