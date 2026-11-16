import { brl, EXPENSE_CATEGORIES, type ExpenseCategory } from "@/lib/format";

export type CategoryTotal = { category: ExpenseCategory; total: number };

/** Barras de despesas por categoria (maior primeiro), com valor e % do total. */
export default function ExpenseBreakdown({ items }: { items: CategoryTotal[] }) {
  const sum = items.reduce((s, i) => s + i.total, 0);
  const list = items.filter((i) => i.total > 0).sort((a, b) => b.total - a.total);
  if (!sum) return null;
  return (
    <div className="space-y-3">
      {list.map(({ category, total }) => {
        const c = EXPENSE_CATEGORIES[category];
        const pct = (total / sum) * 100;
        return (
          <div key={category}>
            <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
              <span className="truncate">
                {c.icon} {c.label}
              </span>
              <span className="shrink-0 font-semibold">
                {brl(total)} <span className="text-xs font-normal text-stone-400">{Math.round(pct)}%</span>
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-stone-100">
              <div className={`h-full rounded-full ${c.color}`} style={{ width: `${pct}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
