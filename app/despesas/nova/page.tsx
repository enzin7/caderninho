import { requireUser } from "@/lib/auth";
import { BackBar } from "@/components/Header";
import ExpenseForm from "@/components/ExpenseForm";

export const dynamic = "force-dynamic";

export default async function NovaDespesa() {
  await requireUser();
  return (
    <div className="flex flex-col gap-[18px]">
      <BackBar href="/despesas" title="Nova despesa" />
      <ExpenseForm />
    </div>
  );
}
