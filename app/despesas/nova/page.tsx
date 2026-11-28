import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { BackBar } from "@/components/Header";
import ExpenseForm from "@/components/ExpenseForm";

export const dynamic = "force-dynamic";

export default async function NovaDespesa() {
  const userId = await requireUser();
  const customCategories = await db.customCategory.findMany({
    where: { userId, kind: "EXPENSE" },
    select: { id: true, name: true, color: true },
    orderBy: { id: "asc" },
  });
  return (
    <div className="flex flex-col gap-[18px]">
      <BackBar href="/despesas" title="Nova despesa" />
      <ExpenseForm customCategories={customCategories} />
    </div>
  );
}
