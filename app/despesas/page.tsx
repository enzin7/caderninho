import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { brl, EXPENSE_CATEGORIES, getExpenseCategoryInfo, METHODS, type ExpenseCategory } from "@/lib/format";
import { monthRange } from "@/lib/month";
import { deleteExpense } from "@/app/actions";
import ActionForm from "@/components/ActionForm";
import Submit from "@/components/Submit";
import FinanceTabs from "@/components/FinanceTabs";
import StackBar from "@/components/StackBar";
import { IconPlus } from "@/components/Icons";

export const dynamic = "force-dynamic";

const dayOf = (d: Date) => d.toLocaleDateString("pt-BR", { day: "2-digit", timeZone: "America/Sao_Paulo" });
const monOf = (d: Date) =>
  d.toLocaleDateString("pt-BR", { month: "short", timeZone: "America/Sao_Paulo" }).replace(".", "");

export default async function Despesas({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const r = monthRange((await searchParams).m);
  const userId = await requireUser();
  const [expenses, receivedAgg, customCats] = await Promise.all([
    db.expense.findMany({
      where: { userId, date: { gte: r.start, lt: r.end } },
      orderBy: [{ date: "desc" }, { id: "desc" }],
    }),
    db.payment.aggregate({
      where: { customer: { userId }, paidAt: { gte: r.start, lt: r.end } },
      _sum: { amount: true },
    }),
    db.customCategory.findMany({
      where: { userId, kind: "EXPENSE" },
      select: { id: true, name: true, color: true },
    }),
  ]);

  const total = expenses.reduce((s, e) => s + e.amount, 0);
  const result = (receivedAgg._sum.amount ?? 0) - total;

  const systemItems = (Object.keys(EXPENSE_CATEGORIES) as ExpenseCategory[]).map((c) => ({
    key: c,
    label: EXPENSE_CATEGORIES[c].label,
    color: EXPENSE_CATEGORIES[c].color,
    value: expenses.filter((e) => e.category === c).reduce((s, e) => s + e.amount, 0),
  }));
  const customItems = customCats.map((c) => ({
    key: `c:${c.id}`,
    label: c.name,
    color: c.color,
    value: expenses.filter((e) => e.category === `c:${c.id}`).reduce((s, e) => s + e.amount, 0),
  }));
  const byCategory = [...systemItems, ...customItems].filter((c) => c.value > 0);

  return (
    <div className="flex flex-col gap-3.5">
      <FinanceTabs tab="despesas" r={r} />

      <div className="card flex flex-col gap-3 rounded-[18px] p-4">
        <div className="flex items-end justify-between">
          <div>
            <div className="text-xs text-muted">Gasto no mês</div>
            <div className="num mt-0.5 font-display text-[30px] font-bold tracking-[-0.03em]">{brl(total)}</div>
          </div>
          <div className="text-right">
            <div className="text-xs text-muted">Lucro</div>
            <div className={`num mt-0.5 text-[17px] font-bold ${result < 0 ? "text-danger" : "text-accent"}`}>
              {brl(result)}
            </div>
          </div>
        </div>
        <StackBar items={byCategory} columns />
      </div>

      {expenses.length === 0 ? (
        <p className="card p-4 text-center text-sm text-muted">Nenhuma despesa neste mês.</p>
      ) : (
        <ul className="card rows overflow-hidden">
          {expenses.map((e) => (
            <li key={e.id}>
              <details>
                <summary className="flex cursor-pointer list-none items-center gap-3 px-3.5 py-2.5">
                  <span className="num w-9 shrink-0 text-center leading-[1.1]">
                    <span className="block text-base font-bold">{dayOf(e.date)}</span>
                    <span className="block text-[10px] text-muted uppercase">{monOf(e.date)}</span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-medium">{e.description}</span>
                    <span className="block text-xs text-muted">
                      {getExpenseCategoryInfo(e.category, customCats).label}
                      {e.method && ` · ${METHODS[e.method].label}`}
                    </span>
                  </span>
                  <span className="num text-[15px] font-semibold">− {brl(e.amount)}</span>
                </summary>
                <ActionForm action={deleteExpense} className="px-3.5 pb-3">
                  <input type="hidden" name="id" value={e.id} />
                  <Submit
                    className="h-10 w-full rounded-xl bg-danger-soft text-sm font-medium text-danger"
                    confirm={`Excluir "${e.description}" (${brl(e.amount)})?`}
                  >
                    Excluir despesa
                  </Submit>
                </ActionForm>
              </details>
            </li>
          ))}
        </ul>
      )}

      <Link href="/despesas/nova" className="fab bg-ink text-paper">
        <IconPlus />
        Nova despesa
      </Link>
    </div>
  );
}
