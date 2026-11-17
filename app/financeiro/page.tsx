import Link from "next/link";
import { db } from "@/lib/db";
import { brl, EXPENSE_CATEGORIES, fmtDate, METHODS, type ExpenseCategory, type Method } from "@/lib/format";
import { monthRange } from "@/lib/month";
import { undoPayment } from "@/app/actions";
import MonthNav from "@/components/MonthNav";
import Submit from "@/components/Submit";
import ExpenseBreakdown from "@/components/ExpenseBreakdown";
import ExpenseList from "@/components/ExpenseList";
import ActionForm from "@/components/ActionForm";

export const dynamic = "force-dynamic";

export default async function Financeiro({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const r = monthRange((await searchParams).m);

  const [payments, openAgg, soldOrders, expenses] = await Promise.all([
    db.payment.findMany({
      where: { paidAt: { gte: r.start, lt: r.end } },
      include: { customer: { select: { name: true } } },
      orderBy: { paidAt: "desc" },
    }),
    db.order.findMany({ where: { paidAt: null }, select: { quantity: true, unitPrice: true, customerId: true } }),
    db.order.findMany({
      where: { createdAt: { gte: r.start, lt: r.end } },
      select: { quantity: true, unitPrice: true },
    }),
    db.expense.findMany({
      where: { date: { gte: r.start, lt: r.end } },
      orderBy: [{ date: "desc" }, { id: "desc" }],
    }),
  ]);

  const received = payments.reduce((s, p) => s + p.amount, 0);
  const toReceive = openAgg.reduce((s, o) => s + o.quantity * o.unitPrice, 0);
  const debtors = new Set(openAgg.map((o) => o.customerId)).size;
  const sold = soldOrders.reduce((s, o) => s + o.quantity * o.unitPrice, 0);
  const spent = expenses.reduce((s, e) => s + e.amount, 0);
  const byCategory = (Object.keys(EXPENSE_CATEGORIES) as ExpenseCategory[]).map((category) => ({
    category,
    total: expenses.filter((e) => e.category === category).reduce((s, e) => s + e.amount, 0),
  }));
  const result = received - spent;

  const byMethod = (Object.keys(METHODS) as Method[])
    .map((m) => {
      const list = payments.filter((p) => p.method === m);
      return { m, total: list.reduce((s, p) => s + p.amount, 0), count: list.length };
    })
    .filter((x) => x.count > 0)
    .sort((a, b) => b.total - a.total);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Financeiro</h1>
      <MonthNav path="/financeiro" {...r} />

      <div className="card bg-choco text-white">
        <div className="text-sm opacity-80">Recebido no mês</div>
        <div className="text-3xl font-bold">{brl(received)}</div>
        <div className="text-sm opacity-80">{payments.length} pagamento(s)</div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Link href="/cobranca" className="card">
          <div className="text-xs text-stone-500">A receber (total)</div>
          <div className="text-lg font-bold text-amber-700 min-[400px]:text-xl">{brl(toReceive)}</div>
          <div className="text-xs text-stone-400">{debtors} cliente(s) →</div>
        </Link>
        <div className="card">
          <div className="text-xs text-stone-500">Vendido no mês</div>
          <div className="text-lg font-bold min-[400px]:text-xl">{brl(sold)}</div>
          <div className="text-xs text-stone-400">fiado + pago</div>
        </div>
        <Link href={`/despesas?m=${r.ym}`} className="card">
          <div className="text-xs text-stone-500">Despesas no mês</div>
          <div className="text-lg font-bold text-red-700 min-[400px]:text-xl">{brl(spent)}</div>
          <div className="text-xs text-stone-400">{expenses.length} lançamento(s) →</div>
        </Link>
        <div className="card">
          <div className="text-xs text-stone-500">Resultado do mês</div>
          <div className={`text-lg font-bold min-[400px]:text-xl ${result < 0 ? "text-red-700" : "text-green-700"}`}>
            {brl(result)}
          </div>
          <div className="text-xs text-stone-400">recebido − despesas</div>
        </div>
      </div>

      <section className="card space-y-3">
        <h2 className="font-bold">Entradas e saídas</h2>
        <div className="flex items-baseline justify-between">
          <span className="text-sm">➕ Recebido</span>
          <span className="font-semibold text-green-700">{brl(received)}</span>
        </div>
        <div className="flex items-baseline justify-between">
          <span className="text-sm">➖ Despesas</span>
          <span className="font-semibold text-red-700">{brl(spent)}</span>
        </div>
        {spent > 0 && (
          <div className="rounded-xl bg-stone-50 p-3">
            <ExpenseBreakdown items={byCategory} />
          </div>
        )}
        <div className="flex items-baseline justify-between border-t border-stone-200 pt-3">
          <span className="font-bold">= Resultado</span>
          <span className={`text-lg font-bold ${result < 0 ? "text-red-700" : "text-green-700"}`}>{brl(result)}</span>
        </div>
        {expenses.length > 0 && (
          <div>
            <h3 className="mt-1 text-sm font-semibold text-stone-500">Últimas despesas</h3>
            <ExpenseList expenses={expenses.slice(0, 5)} />
            <Link href={`/despesas?m=${r.ym}`} className="btn-ghost mt-1 w-full text-sm">
              {expenses.length > 5 ? `Ver todas as ${expenses.length} despesas` : "Lançar ou ver despesas"} →
            </Link>
          </div>
        )}
      </section>

      <section className="card space-y-3">
        <h2 className="font-bold">Por forma de pagamento</h2>
        {byMethod.length === 0 && <p className="text-sm text-stone-400">Nenhum pagamento neste mês.</p>}
        {byMethod.map(({ m, total, count }) => (
          <div key={m}>
            <div className="mb-1 flex justify-between text-sm">
              <span>
                {METHODS[m].icon} {METHODS[m].label} <span className="text-stone-400">({count})</span>
              </span>
              <span className="font-semibold">
                {brl(total)}{" "}
                <span className="text-xs font-normal text-stone-400">{Math.round((total / received) * 100)}%</span>
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-stone-100">
              <div
                className={`h-full rounded-full ${METHODS[m].color}`}
                style={{ width: `${(total / received) * 100}%` }}
              />
            </div>
          </div>
        ))}
      </section>

      <section className="card">
        <h2 className="mb-2 font-bold">Pagamentos recebidos</h2>
        {payments.length === 0 && <p className="text-sm text-stone-400">Nada por aqui.</p>}
        <ul className="divide-y divide-stone-100">
          {payments.map((p) => (
            <li key={p.id}>
              <details className="py-2">
                <summary className="flex cursor-pointer list-none items-center justify-between">
                  <div>
                    <div className="font-medium">{p.customer.name}</div>
                    <div className="text-xs text-stone-400">
                      {fmtDate(p.paidAt)} · {METHODS[p.method].icon} {METHODS[p.method].label}
                    </div>
                  </div>
                  <span className="font-semibold text-green-700">{brl(p.amount)}</span>
                </summary>
                <ActionForm action={undoPayment} className="mt-2">
                  <input type="hidden" name="id" value={p.id} />
                  <Submit
                    className="w-full rounded-lg bg-red-50 py-2 text-sm text-red-600"
                    confirm="Estornar? Os pedidos voltam para 'em aberto'."
                  >
                    Estornar pagamento
                  </Submit>
                </ActionForm>
              </details>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
