import { db } from "@/lib/db";
import { brl, EXPENSE_CATEGORIES, fmtDate, type ExpenseCategory } from "@/lib/format";
import { brtNow, monthRange } from "@/lib/month";
import { addExpense, deleteExpense } from "@/app/actions";
import MonthNav from "@/components/MonthNav";
import Submit from "@/components/Submit";

export const dynamic = "force-dynamic";

export default async function Despesas({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const r = monthRange((await searchParams).m);
  const expenses = await db.expense.findMany({
    where: { date: { gte: r.start, lt: r.end } },
    orderBy: [{ date: "desc" }, { id: "desc" }],
  });

  const total = expenses.reduce((s, e) => s + e.amount, 0);
  const byCategory = (Object.keys(EXPENSE_CATEGORIES) as ExpenseCategory[])
    .map((c) => ({ c, total: expenses.filter((e) => e.category === c).reduce((s, e) => s + e.amount, 0) }))
    .filter((x) => x.total > 0)
    .sort((a, b) => b.total - a.total);
  const today = brtNow().toISOString().slice(0, 10);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Despesas</h1>
      <MonthNav path="/despesas" {...r} />

      <div className="card bg-choco text-white">
        <div className="text-sm opacity-80">Gasto no mês</div>
        <div className="text-3xl font-bold">{brl(total)}</div>
        <div className="text-sm opacity-80">{expenses.length} despesa(s)</div>
      </div>

      <form action={addExpense} className="card space-y-3">
        <h2 className="font-bold">Nova despesa</h2>
        <input name="description" className="input" placeholder="Ex: Chocolate meio amargo 1kg" required />
        <div className="grid grid-cols-2 gap-2">
          <input name="amount" className="input" placeholder="Valor (ex: 42,90)" inputMode="decimal" required />
          <input name="date" type="date" className="input" defaultValue={today} max={today} required />
        </div>
        <fieldset>
          <legend className="label">Categoria</legend>
          <div className="grid grid-cols-3 gap-2">
            {(Object.keys(EXPENSE_CATEGORIES) as ExpenseCategory[]).map((c) => (
              <label key={c} className="cursor-pointer">
                <input
                  type="radio"
                  name="category"
                  value={c}
                  defaultChecked={c === "INGREDIENTE"}
                  className="peer sr-only"
                />
                <span className="block rounded-xl border-2 border-stone-200 bg-white px-2 py-2 text-center text-sm font-semibold peer-checked:border-choco peer-checked:bg-amber-50 peer-focus-visible:ring-2 peer-focus-visible:ring-amber-200">
                  {EXPENSE_CATEGORIES[c].icon} {EXPENSE_CATEGORIES[c].label}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <Submit className="btn w-full">Lançar despesa</Submit>
      </form>

      {byCategory.length > 0 && (
        <section className="card space-y-3">
          <h2 className="font-bold">Por categoria</h2>
          {byCategory.map(({ c, total: t }) => (
            <div key={c}>
              <div className="mb-1 flex justify-between text-sm">
                <span>
                  {EXPENSE_CATEGORIES[c].icon} {EXPENSE_CATEGORIES[c].label}
                </span>
                <span className="font-semibold">
                  {brl(t)} <span className="text-xs font-normal text-stone-400">{Math.round((t / total) * 100)}%</span>
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-stone-100">
                <div
                  className={`h-full rounded-full ${EXPENSE_CATEGORIES[c].color}`}
                  style={{ width: `${(t / total) * 100}%` }}
                />
              </div>
            </div>
          ))}
        </section>
      )}

      <section className="card">
        <h2 className="mb-2 font-bold">Lançamentos</h2>
        {expenses.length === 0 && <p className="text-sm text-stone-400">Nenhuma despesa neste mês.</p>}
        <ul className="divide-y divide-stone-100">
          {expenses.map((e) => (
            <li key={e.id} className="flex items-center justify-between gap-2 py-2">
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{e.description}</div>
                <div className="text-xs text-stone-400">
                  {fmtDate(e.date)} · {EXPENSE_CATEGORIES[e.category].icon} {EXPENSE_CATEGORIES[e.category].label}
                </div>
              </div>
              <span className="font-semibold text-red-700">{brl(e.amount)}</span>
              <form action={deleteExpense}>
                <input type="hidden" name="id" value={e.id} />
                <Submit className="px-2 text-stone-400" confirm="Excluir esta despesa?">
                  ✕
                </Submit>
              </form>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
