import Link from "next/link";
import { getBills } from "@/lib/billing";
import { getSettings } from "@/lib/db";
import { brl } from "@/lib/format";
import ChargeAll from "@/components/ChargeAll";

export const dynamic = "force-dynamic";

export default async function Cobranca() {
  const [bills, settings] = await Promise.all([getBills(), getSettings()]);
  const total = bills.reduce((s, b) => s + b.total, 0);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Cobrança</h1>

      <div className="card bg-choco text-white">
        <div className="text-sm opacity-80">A receber</div>
        <div className="text-3xl font-bold">{brl(total)}</div>
        <div className="text-sm opacity-80">{bills.length} cliente(s)</div>
      </div>

      {!settings.pixKey && (
        <Link href="/config" className="card block border-amber-300 bg-amber-50 text-sm">
          ⚠️ Configure sua chave PIX antes de cobrar →
        </Link>
      )}

      {bills.length === 0 ? (
        <p className="text-center text-stone-400">Ninguém devendo 🎉</p>
      ) : (
        <ChargeAll bills={bills} />
      )}
    </div>
  );
}
