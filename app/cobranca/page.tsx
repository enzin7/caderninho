import Link from "next/link";
import { db, getSettings } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getBills } from "@/lib/billing";
import { monthRange } from "@/lib/month";
import ChargeAll from "@/components/ChargeAll";
import { TopBar } from "@/components/Header";
import { IconChevron } from "@/components/Icons";

export const dynamic = "force-dynamic";

export default async function Cobranca() {
  const userId = await requireUser();
  const r = monthRange();
  const [bills, settings, payments] = await Promise.all([
    getBills(userId),
    getSettings(userId),
    db.payment.findMany({
      where: { customer: { userId }, paidAt: { gte: r.start, lt: r.end } },
      include: { customer: { select: { name: true } } },
      orderBy: { paidAt: "desc" },
    }),
  ]);

  // quem já pagou neste mês e não deve mais nada aparece no fim, como "Paga"
  const owing = new Set(bills.map((b) => b.id));
  const paid = new Map<
    number,
    { id: number; name: string; amount: number; method: (typeof payments)[number]["method"] }
  >();
  for (const p of payments) {
    if (owing.has(p.customerId)) continue;
    const cur = paid.get(p.customerId);
    if (cur) cur.amount += p.amount;
    else paid.set(p.customerId, { id: p.customerId, name: p.customer.name, amount: p.amount, method: p.method });
  }
  const month = r.label.split(" ")[0];

  return (
    <div className="flex flex-col gap-4">
      <TopBar />
      <div>
        <h1 className="h1">Cobrança</h1>
        <div className="mt-0.5 text-[13px] text-muted">Fechamento de {month}</div>
      </div>

      {!settings.pixKey && (
        <Link
          href="/config"
          className="card flex items-center gap-2 border-warn/40 bg-[#fdf6ec] p-3.5 text-sm text-warn"
        >
          <span className="flex-1">Configure sua chave PIX para a cobrança ir com o código copia e cola.</span>
          <IconChevron size={16} />
        </Link>
      )}

      <ChargeAll bills={bills} paid={[...paid.values()]} />
    </div>
  );
}
