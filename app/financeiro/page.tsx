import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { brl, fmtDate, METHODS, type Method } from "@/lib/format";
import { brtDay, brtMonth, monthRange, yearRange } from "@/lib/month";
import { undoPayment } from "@/app/actions";
import Submit from "@/components/Submit";
import ActionForm from "@/components/ActionForm";
import FinanceTabs from "@/components/FinanceTabs";
import StackBar from "@/components/StackBar";
import { IconChevron } from "@/components/Icons";

export const dynamic = "force-dynamic";

const MONTH_LABELS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

export default async function Financeiro({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const m = (await searchParams).m ?? "";
  const userId = await requireUser();
  const mine = { customer: { userId } };

  // ── Modo ANO ──────────────────────────────────────────────────────────────
  if (/^\d{4}$/.test(m)) {
    const yr = yearRange(m);

    const [payments, openAgg, orders, spentAgg] = await Promise.all([
      db.payment.findMany({
        where: { ...mine, paidAt: { gte: yr.start, lt: yr.end } },
        select: { amount: true, method: true, paidAt: true },
      }),
      db.order.findMany({
        where: { ...mine, paidAt: null },
        select: { quantity: true, unitPrice: true, customerId: true },
      }),
      db.order.findMany({
        where: { ...mine, createdAt: { gte: yr.start, lt: yr.end } },
        include: { customer: { select: { name: true } } },
      }),
      db.expense.aggregate({ where: { userId, date: { gte: yr.start, lt: yr.end } }, _sum: { amount: true } }),
    ]);

    const received = payments.reduce((s, p) => s + p.amount, 0);
    const spent = spentAgg._sum.amount ?? 0;
    const result = received - spent;
    const toReceive = openAgg.reduce((s, o) => s + o.quantity * o.unitPrice, 0);
    const debtors = new Set(openAgg.map((o) => o.customerId)).size;
    const sold = orders.reduce((s, o) => s + o.quantity * o.unitPrice, 0);
    const sales = new Set(orders.map((o) => o.saleId ?? o.id)).size;

    // vendas por mês
    const monthly = Array.from({ length: 12 }, () => 0);
    for (const o of orders) monthly[brtMonth(o.createdAt)] += o.quantity * o.unitPrice;
    const maxMonth = Math.max(...monthly);
    const bestMonth = monthly.indexOf(maxMonth);
    const curMonth = yr.isCurrent ? new Date().getMonth() : 11;

    // por produto e por cliente
    const prodMap = new Map<number, { name: string; qty: number; total: number }>();
    const custMap = new Map<number, { id: number; name: string; total: number; buys: Set<number> }>();
    for (const o of orders) {
      if (o.productId) {
        const p = prodMap.get(o.productId) ?? { name: o.productName, qty: 0, total: 0 };
        p.qty += o.quantity;
        p.total += o.quantity * o.unitPrice;
        prodMap.set(o.productId, p);
      }
      const c = custMap.get(o.customerId) ?? { id: o.customerId, name: o.customer.name, total: 0, buys: new Set() };
      c.total += o.quantity * o.unitPrice;
      c.buys.add(o.saleId ?? o.id);
      custMap.set(o.customerId, c);
    }
    const products = [...prodMap.values()].sort((a, b) => b.total - a.total).slice(0, 5);
    const customers = [...custMap.values()].sort((a, b) => b.total - a.total).slice(0, 5);

    return (
      <div className="flex flex-col gap-3.5">
        <FinanceTabs tab="ano" yr={yr} />

        <div className="card-dark">
          <div className="text-xs text-on-dark">Recebido em {yr.year}</div>
          <div className="num mt-0.5 font-display text-[34px] font-bold tracking-[-0.03em]">{brl(received)}</div>
          <div className="mt-3.5 grid grid-cols-2 gap-2 border-t border-[#2e2f31] pt-3.5">
            <Link href={`/despesas?m=${yr.year}`}>
              <div className="text-xs text-on-dark">Despesas</div>
              <div className="num mt-0.5 font-semibold">− {brl(spent)}</div>
            </Link>
            <div>
              <div className="text-xs text-on-dark">Lucro</div>
              <div className={`num mt-0.5 font-semibold ${result < 0 ? "text-[#ff9b8f]" : "text-accent-on-dark"}`}>
                {brl(result)}
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Link href="/cobranca" className="card rounded-[14px] p-3">
            <div className="text-xs text-muted">A receber (total)</div>
            <div className="num mt-0.5 text-lg font-bold">{brl(toReceive)}</div>
            <div className="text-xs text-muted">
              {debtors} {debtors === 1 ? "cliente" : "clientes"}
            </div>
          </Link>
          <div className="card rounded-[14px] p-3">
            <div className="text-xs text-muted">Vendido em {yr.year}</div>
            <div className="num mt-0.5 text-lg font-bold">{brl(sold)}</div>
            <div className="num text-xs text-muted">
              {sales} {sales === 1 ? "pedido" : "pedidos"}
              {sales > 0 && ` · média ${brl(Math.round(sold / sales))}`}
            </div>
          </div>
        </div>

        <section className="card p-4">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="text-[15px] font-semibold">Vendas por mês</h2>
            {maxMonth > 0 && <span className="text-xs text-muted">pico {MONTH_LABELS[bestMonth]}</span>}
          </div>
          <div className="flex h-18 items-end gap-[3px]">
            {monthly.map((v, i) => (
              <div key={i} className="flex h-full flex-1 flex-col justify-end" title={`${MONTH_LABELS[i]}: ${brl(v)}`}>
                <div
                  className={`rounded-t-[2px] ${
                    v && i === bestMonth ? "bg-accent" : i > curMonth ? "bg-subtle" : "bg-bar"
                  }`}
                  style={{ height: v ? `${Math.max(4, (v / maxMonth) * 100)}%` : "2px" }}
                />
              </div>
            ))}
          </div>
          <div className="mt-1.5 flex justify-between text-[11px] text-muted">
            {MONTH_LABELS.map((l) => (
              <span key={l}>{l}</span>
            ))}
          </div>
        </section>

        {products.length > 0 && (
          <section className="card p-4">
            <h2 className="mb-2 text-[15px] font-semibold">Mais vendidos</h2>
            <ul className="rows">
              {products.map((p, i) => (
                <li key={p.name} className="flex items-center gap-2 py-2 text-sm">
                  <span className="num w-4 text-muted">{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate">{p.name}</span>
                  <span className="num text-[13px] text-muted">{p.qty} un</span>
                  <span className="num w-24 text-right font-semibold">{brl(p.total)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {customers.length > 0 && (
          <section className="card p-4">
            <h2 className="mb-2 text-[15px] font-semibold">Quem mais comprou</h2>
            <ul className="rows">
              {customers.map((c, i) => (
                <li key={c.id}>
                  <Link href={`/clientes/${c.id}`} className="flex items-center gap-2 py-2 text-sm">
                    <span className="num w-4 text-muted">{i + 1}</span>
                    <span className="min-w-0 flex-1 truncate">{c.name}</span>
                    <span className="num text-[13px] text-muted">
                      {c.buys.size} {c.buys.size === 1 ? "pedido" : "pedidos"}
                    </span>
                    <span className="num w-24 text-right font-semibold">{brl(c.total)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    );
  }

  // ── Modo MÊS (original) ───────────────────────────────────────────────────
  const r = monthRange(m || undefined);

  const [payments, openAgg, orders, spentAgg] = await Promise.all([
    db.payment.findMany({
      where: { ...mine, paidAt: { gte: r.start, lt: r.end } },
      include: { customer: { select: { name: true } } },
      orderBy: { paidAt: "desc" },
    }),
    db.order.findMany({
      where: { ...mine, paidAt: null },
      select: { quantity: true, unitPrice: true, customerId: true },
    }),
    db.order.findMany({
      where: { ...mine, createdAt: { gte: r.start, lt: r.end } },
      include: { customer: { select: { name: true } } },
    }),
    db.expense.aggregate({ where: { userId, date: { gte: r.start, lt: r.end } }, _sum: { amount: true } }),
  ]);

  const received = payments.reduce((s, p) => s + p.amount, 0);
  const spent = spentAgg._sum.amount ?? 0;
  const result = received - spent;
  const toReceive = openAgg.reduce((s, o) => s + o.quantity * o.unitPrice, 0);
  const debtors = new Set(openAgg.map((o) => o.customerId)).size;
  const sold = orders.reduce((s, o) => s + o.quantity * o.unitPrice, 0);
  const sales = new Set(orders.map((o) => o.saleId ?? o.id)).size;

  const byMethod = (Object.keys(METHODS) as Method[]).map((m) => ({
    key: m,
    label: METHODS[m].label,
    color: METHODS[m].color,
    value: payments.filter((p) => p.method === m).reduce((s, p) => s + p.amount, 0),
  }));

  // vendas por dia
  const daily = Array.from({ length: r.days }, () => 0);
  for (const o of orders) daily[brtDay(o.createdAt) - 1] += o.quantity * o.unitPrice;
  const maxDay = Math.max(...daily);
  const bestDay = daily.indexOf(maxDay) + 1;
  const todayIdx = r.isCurrent ? brtDay(new Date()) - 1 : r.days;

  // por produto e por cliente
  const prodMap = new Map<number, { name: string; qty: number; total: number }>();
  const custMap = new Map<number, { id: number; name: string; total: number; buys: Set<number> }>();
  for (const o of orders) {
    if (o.productId) {
      const p = prodMap.get(o.productId) ?? { name: o.productName, qty: 0, total: 0 };
      p.qty += o.quantity;
      p.total += o.quantity * o.unitPrice;
      prodMap.set(o.productId, p);
    }
    const c = custMap.get(o.customerId) ?? { id: o.customerId, name: o.customer.name, total: 0, buys: new Set() };
    c.total += o.quantity * o.unitPrice;
    c.buys.add(o.saleId ?? o.id);
    custMap.set(o.customerId, c);
  }
  const products = [...prodMap.values()].sort((a, b) => b.total - a.total).slice(0, 5);
  const customers = [...custMap.values()].sort((a, b) => b.total - a.total).slice(0, 5);

  return (
    <div className="flex flex-col gap-3.5">
      <FinanceTabs tab="resumo" r={r} />

      <div className="card-dark">
        <div className="text-xs text-on-dark">Recebido no mês</div>
        <div className="num mt-0.5 font-display text-[34px] font-bold tracking-[-0.03em]">{brl(received)}</div>
        <div className="mt-3.5 grid grid-cols-2 gap-2 border-t border-[#2e2f31] pt-3.5">
          <Link href={`/despesas?m=${r.ym}`}>
            <div className="text-xs text-on-dark">Despesas</div>
            <div className="num mt-0.5 font-semibold">− {brl(spent)}</div>
          </Link>
          <div>
            <div className="text-xs text-on-dark">Lucro</div>
            <div className={`num mt-0.5 font-semibold ${result < 0 ? "text-[#ff9b8f]" : "text-accent-on-dark"}`}>
              {brl(result)}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Link href="/cobranca" className="card rounded-[14px] p-3">
          <div className="text-xs text-muted">A receber (total)</div>
          <div className="num mt-0.5 text-lg font-bold">{brl(toReceive)}</div>
          <div className="text-xs text-muted">
            {debtors} {debtors === 1 ? "cliente" : "clientes"}
          </div>
        </Link>
        <div className="card rounded-[14px] p-3">
          <div className="text-xs text-muted">Vendido no mês</div>
          <div className="num mt-0.5 text-lg font-bold">{brl(sold)}</div>
          <div className="num text-xs text-muted">
            {sales} {sales === 1 ? "pedido" : "pedidos"}
            {sales > 0 && ` · média ${brl(Math.round(sold / sales))}`}
          </div>
        </div>
      </div>

      <section className="card flex flex-col gap-3 p-4">
        <h2 className="text-[15px] font-semibold">Forma de pagamento</h2>
        {received ? <StackBar items={byMethod} /> : <p className="text-sm text-muted">Nenhum pagamento neste mês.</p>}
      </section>

      <section className="card p-4">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-[15px] font-semibold">Vendas por dia</h2>
          {maxDay > 0 && <span className="text-xs text-muted">pico dia {bestDay}</span>}
        </div>
        <div className="flex h-18 items-end gap-[3px]">
          {daily.map((v, i) => (
            <div key={i} className="flex h-full flex-1 flex-col justify-end" title={`Dia ${i + 1}: ${brl(v)}`}>
              <div
                className={`rounded-t-[2px] ${
                  v && i === bestDay - 1 ? "bg-accent" : i > todayIdx ? "bg-subtle" : "bg-bar"
                }`}
                style={{ height: v ? `${Math.max(4, (v / maxDay) * 100)}%` : "2px" }}
              />
            </div>
          ))}
        </div>
        <div className="num mt-1.5 flex justify-between text-[11px] text-muted">
          <span>1</span>
          <span>{Math.ceil(r.days / 2)}</span>
          <span>{r.days}</span>
        </div>
      </section>

      {products.length > 0 && (
        <section className="card p-4">
          <h2 className="mb-2 text-[15px] font-semibold">Mais vendidos</h2>
          <ul className="rows">
            {products.map((p, i) => (
              <li key={p.name} className="flex items-center gap-2 py-2 text-sm">
                <span className="num w-4 text-muted">{i + 1}</span>
                <span className="min-w-0 flex-1 truncate">{p.name}</span>
                <span className="num text-[13px] text-muted">{p.qty} un</span>
                <span className="num w-24 text-right font-semibold">{brl(p.total)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {customers.length > 0 && (
        <section className="card p-4">
          <h2 className="mb-2 text-[15px] font-semibold">Quem mais comprou</h2>
          <ul className="rows">
            {customers.map((c, i) => (
              <li key={c.id}>
                <Link href={`/clientes/${c.id}`} className="flex items-center gap-2 py-2 text-sm">
                  <span className="num w-4 text-muted">{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate">{c.name}</span>
                  <span className="num text-[13px] text-muted">
                    {c.buys.size} {c.buys.size === 1 ? "pedido" : "pedidos"}
                  </span>
                  <span className="num w-24 text-right font-semibold">{brl(c.total)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="flex flex-col gap-2">
        <h2 className="section-title">Pagamentos recebidos</h2>
        {payments.length === 0 ? (
          <p className="card p-4 text-sm text-muted">Nada por aqui.</p>
        ) : (
          <ul className="card rows overflow-hidden">
            {payments.map((p) => (
              <li key={p.id}>
                <details className="group">
                  <summary className="flex cursor-pointer list-none items-center gap-3 px-3.5 py-2.5">
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[15px] font-medium">{p.customer.name}</div>
                      <div className="num text-xs text-muted">
                        {fmtDate(p.paidAt)} · {METHODS[p.method].label}
                      </div>
                    </div>
                    <span className="num font-semibold text-accent">{brl(p.amount)}</span>
                    <IconChevron size={14} className="text-faint transition group-open:rotate-90" />
                  </summary>
                  <ActionForm action={undoPayment} className="px-3.5 pb-3">
                    <input type="hidden" name="id" value={p.id} />
                    <Submit
                      className="h-10 w-full rounded-xl bg-danger-soft text-sm font-medium text-danger"
                      confirm="Estornar? Os pedidos voltam para 'em aberto'."
                    >
                      Estornar pagamento
                    </Submit>
                  </ActionForm>
                </details>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
