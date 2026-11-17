import { db } from "@/lib/db";
import { brl, EXPENSE_CATEGORIES, type ExpenseCategory } from "@/lib/format";
import { brtNow, monthRange } from "@/lib/month";
import { addExpense } from "@/app/actions";
import MonthNav from "@/components/MonthNav";
import Submit from "@/components/Submit";
import ExpenseBreakdown from "@/components/ExpenseBreakdown";
import ExpenseList from "@/components/ExpenseList";
import ActionForm from "@/components/ActionForm";

export const dynamic = "force-dynamic";

export default async function Despesas({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const r = monthRange((await searchParams).m);
  const expenses = await db.expense.findMany({
    where: { date: { gte: r.start, lt: r.end } },
    orderBy: [{ date: "desc" }, { id: "desc" }],
  });

  const total = expenses.reduce((s, e) => s + e.amount, 0);
  const byCategory = (Object.keys(EXPENSE_CATEGORIES) as ExpenseCategory[]).map((category) => ({
    category,
    total: expenses.filter((e) => e.category === category).reduce((s, e) => s + e.amount, 0),
  }));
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

      <ActionForm action={addExpense} resetOnSuccess className="card space-y-3">
        <h2 className="font-bold">Nova despesa</h2>
        <div>
          <label className="label" htmlFor="exp-desc">
            O que comprou
          </label>
          <input
            id="exp-desc"
            name="description"
            className="input"
            placeholder="Ex: Chocolate meio amargo 1kg"
            autoComplete="off"
            enterKeyHint="next"
            required
          />
        </div>
        <div className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] min-[380px]:gap-2">
          <div>
            <label className="label" htmlFor="exp-amount">
              Valor
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-stone-400">R$</span>
              <input
                id="exp-amount"
                name="amount"
                className="input pl-11 text-lg font-semibold"
                placeholder="0,00"
                inputMode="decimal"
                autoComplete="off"
                required
              />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="exp-date">
              Data
            </label>
            <input
              id="exp-date"
              name="date"
              type="date"
              className="input px-3"
              defaultValue={today}
              max={today}
              required
            />
          </div>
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
                <span className="flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-xl border-2 border-stone-200 bg-white px-1 py-2 text-center text-xs font-semibold peer-checked:border-choco peer-checked:bg-amber-50 peer-focus-visible:ring-2 peer-focus-visible:ring-amber-200">
                  <span className="text-lg leading-none">{EXPENSE_CATEGORIES[c].icon}</span>
                  {EXPENSE_CATEGORIES[c].label}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <Submit className="btn w-full">Lançar despesa</Submit>
      </ActionForm>

      {total > 0 && (
        <section className="card space-y-3">
          <h2 className="font-bold">Por categoria</h2>
          <ExpenseBreakdown items={byCategory} />
        </section>
      )}

      <section className="card">
        <h2 className="mb-1 font-bold">Lançamentos</h2>
        {expenses.length === 0 ? (
          <p className="text-sm text-stone-400">Nenhuma despesa neste mês.</p>
        ) : (
          <ExpenseList expenses={expenses} deletable />
        )}
      </section>
    </div>
  );
}
