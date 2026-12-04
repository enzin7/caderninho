import Link from "next/link";
import MonthNav from "./MonthNav";
import { TopBar } from "./Header";
import type { monthRange } from "@/lib/month";

/** Topo comum de Financeiro: marca + mês, título e o seletor Resumo / Despesas. */
export default function FinanceTabs({ tab, r }: { tab: "resumo" | "despesas"; r: ReturnType<typeof monthRange> }) {
  const path = tab === "resumo" ? "/financeiro" : "/despesas";
  const item = (href: string, label: string, on: boolean) => (
    <Link
      href={`${href}?m=${r.ym}`}
      aria-current={on ? "page" : undefined}
      className={`flex h-9 items-center justify-center rounded-[9px] text-sm ${
        on ? "bg-surface font-semibold shadow-[0_1px_2px_rgba(23,24,26,.08)]" : "font-medium text-ink-2"
      }`}
    >
      {label}
    </Link>
  );
  return (
    <>
      <TopBar right={<MonthNav path={path} {...r} />} />
      <h1 className="h1">Financeiro</h1>
      <div className="grid grid-cols-2 rounded-xl bg-segment p-1">
        {item("/financeiro", "Resumo", tab === "resumo")}
        {item("/despesas", "Despesas", tab === "despesas")}
      </div>
    </>
  );
}
