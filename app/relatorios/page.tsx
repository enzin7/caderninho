import Link from "next/link";
import { db } from "@/lib/db";
import { brl } from "@/lib/format";
import { brtDay, monthRange } from "@/lib/month";
import MonthNav from "@/components/MonthNav";

export const dynamic = "force-dynamic";

export default async function Relatorios({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const r = monthRange((await searchParams).m);

  const orders = await db.order.findMany({
    where: { createdAt: { gte: r.start, lt: r.end } },
    include: { customer: { select: { name: true } } },
  });

  const total = orders.reduce((s, o) => s + o.quantity * o.unitPrice, 0);
  const units = orders.reduce((s, o) => s + o.quantity, 0);
  const sales = new Set(orders.map((o) => o.saleId ?? o.id)).size;
  const ticket = sales ? Math.round(total / sales) : 0;
  const paidPct = total
    ? Math.round((orders.filter((o) => o.paidAt).reduce((s, o) => s + o.quantity * o.unitPrice, 0) / total) * 100)
    : 0;

  // por produto
  const prodMap = new Map<number, { name: string; qty: number; total: number }>();
  for (const o of orders) {
    const p = prodMap.get(o.productId) ?? { name: o.productName, qty: 0, total: 0 };
    p.qty += o.quantity;
    p.total += o.quantity * o.unitPrice;
    prodMap.set(o.productId, p);
  }
  const products = [...prodMap.values()].sort((a, b) => b.total - a.total);

  // por cliente
  const custMap = new Map<number, { id: number; name: string; total: number; buys: Set<number> }>();
  for (const o of orders) {
    const c = custMap.get(o.customerId) ?? { id: o.customerId, name: o.customer.name, total: 0, buys: new Set() };
    c.total += o.quantity * o.unitPrice;
    c.buys.add(o.saleId ?? o.id);
    custMap.set(o.customerId, c);
  }
  const customers = [...custMap.values()].sort((a, b) => b.total - a.total).slice(0, 10);

  // por dia
  const daily = Array.from({ length: r.days }, () => 0);
  for (const o of orders) daily[brtDay(o.createdAt) - 1] += o.quantity * o.unitPrice;
  const maxDay = Math.max(1, ...daily);
  const bestDay = daily.indexOf(Math.max(...daily)) + 1;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Relatórios</h1>
      <MonthNav path="/relatorios" {...r} />

      <div className="grid grid-cols-2 gap-3">
        <Stat label="Vendido" value={brl(total)} />
        <Stat label="Unidades" value={String(units)} />
        <Stat label="Pedidos" value={String(sales)} sub={`ticket médio ${brl(ticket)}`} />
        <Stat label="Já recebido" value={`${paidPct}%`} sub="das vendas do mês" />
      </div>

      <section className="card">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="font-bold">Vendas por dia</h2>
          {total > 0 && <span className="text-xs text-stone-400">melhor dia: {bestDay}</span>}
        </div>
        <div className="flex h-28 items-end gap-[2px]">
          {daily.map((v, i) => (
            <div key={i} className="flex h-full flex-1 flex-col justify-end" title={`Dia ${i + 1}: ${brl(v)}`}>
              <div
                className={`rounded-t-sm ${v ? "bg-choco-light" : "bg-stone-100"}`}
                style={{ height: v ? `${Math.max(4, (v / maxDay) * 100)}%` : "2px" }}
              />
            </div>
          ))}
        </div>
        <div className="mt-1 flex justify-between text-[10px] text-stone-400">
          <span>1</span>
          <span>{Math.ceil(r.days / 2)}</span>
          <span>{r.days}</span>
        </div>
      </section>

      <section className="card space-y-3">
        <h2 className="font-bold">Produtos mais vendidos</h2>
        {products.length === 0 && <p className="text-sm text-stone-400">Sem vendas neste mês.</p>}
        {products.map((p, i) => (
          <div key={p.name}>
            <div className="mb-1 flex justify-between text-sm">
              <span>
                <span className="text-stone-400">{i + 1}.</span> {p.name}{" "}
                <span className="text-stone-400">· {p.qty} un</span>
              </span>
              <span className="font-semibold">{brl(p.total)}</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-stone-100">
              <div
                className="h-full rounded-full bg-amber-500"
                style={{ width: `${(p.total / products[0].total) * 100}%` }}
              />
            </div>
          </div>
        ))}
      </section>

      <section className="card">
        <h2 className="mb-2 font-bold">Melhores clientes</h2>
        {customers.length === 0 && <p className="text-sm text-stone-400">Sem vendas neste mês.</p>}
        <ul className="divide-y divide-stone-100">
          {customers.map((c, i) => (
            <li key={c.id}>
              <Link href={`/clientes/${c.id}`} className="flex items-center justify-between py-2">
                <span>
                  <span className="text-stone-400">{i + 1}.</span> {c.name}{" "}
                  <span className="text-xs text-stone-400">· {c.buys.size} pedido(s)</span>
                </span>
                <span className="font-semibold">{brl(c.total)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="card">
      <div className="text-xs text-stone-500">{label}</div>
      <div className="text-xl font-bold">{value}</div>
      {sub && <div className="text-xs text-stone-400">{sub}</div>}
    </div>
  );
}
