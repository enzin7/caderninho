import { deleteExpense } from "@/app/actions";
import { brl, EXPENSE_CATEGORIES, fmtDate, type ExpenseCategory } from "@/lib/format";
import Submit from "./Submit";
import ActionForm from "./ActionForm";

type E = { id: number; description: string; amount: number; category: ExpenseCategory; date: Date };

export default function ExpenseList({ expenses, deletable = false }: { expenses: E[]; deletable?: boolean }) {
  return (
    <ul className="divide-y divide-stone-100">
      {expenses.map((e) => (
        <li key={e.id} className="flex items-center gap-2 py-2.5">
          <div className="min-w-0 flex-1">
            <div className="line-clamp-2 leading-snug font-medium break-words">{e.description}</div>
            <div className="mt-0.5 text-xs text-stone-400">
              {fmtDate(e.date)} · {EXPENSE_CATEGORIES[e.category].icon} {EXPENSE_CATEGORIES[e.category].label}
            </div>
          </div>
          <span className="shrink-0 font-semibold text-red-700">{brl(e.amount)}</span>
          {deletable && (
            <ActionForm action={deleteExpense} className="-mr-2 shrink-0">
              <input type="hidden" name="id" value={e.id} />
              <Submit
                className="flex h-11 w-11 items-center justify-center rounded-full text-lg text-stone-400 active:bg-stone-100"
                confirm={`Excluir "${e.description}" (${brl(e.amount)})?`}
              >
                <span aria-label="Excluir despesa">✕</span>
              </Submit>
            </ActionForm>
          )}
        </li>
      ))}
    </ul>
  );
}
