import Link from "next/link";
import MonthNav from "./MonthNav";
import { TopBar } from "./Header";
import { IconBack, IconChevron } from "./Icons";
import type { monthRange, yearRange } from "@/lib/month";

function YearNav({ yr }: { yr: ReturnType<typeof yearRange> }) {
  return (
    <div className="flex h-10 items-center rounded-xl border border-line bg-surface">
      <Link href={`/financeiro?m=${yr.prev}`} aria-label="Ano anterior" className="flex h-full w-9 items-center justify-center">
        <IconBack size={16} strokeWidth={2} />
      </Link>
      <span className="num text-[13px] font-semibold">{yr.year}</span>
      {yr.isCurrent ? (
        <span aria-hidden="true" className="flex h-full w-9 items-center justify-center text-on-dark">
          <IconChevron size={16} />
        </span>
      ) : (
        <Link href={`/financeiro?m=${yr.next}`} aria-label="Próximo ano" className="flex h-full w-9 items-center justify-center">
          <IconChevron size={16} />
        </Link>
      )}
    </div>
  );
}

/** Topo comum de Financeiro: marca + mês/ano, título e o seletor Resumo / Despesas / Ano. */
export default function FinanceTabs({
  tab,
  r,
  yr,
}: {
  tab: "resumo" | "despesas" | "ano";
  r?: ReturnType<typeof monthRange>;
  yr?: ReturnType<typeof yearRange>;
}) {
  const ym = r?.ym ?? "";
  const year = yr?.year ?? r?.ym.slice(0, 4) ?? new Date().getFullYear().toString();

  const item = (href: string, label: string, on: boolean) => (
    <Link
      href={href}
      aria-current={on ? "page" : undefined}
      className={`flex h-9 items-center justify-center rounded-[9px] text-sm ${
        on ? "bg-surface font-semibold shadow-[0_1px_2px_rgba(23,24,26,.08)]" : "font-medium text-ink-2"
      }`}
    >
      {label}
    </Link>
  );

  const nav = tab === "ano" && yr ? <YearNav yr={yr} /> : r ? <MonthNav path="/financeiro" {...r} /> : null;

  return (
    <>
      <TopBar right={nav} />
      <h1 className="h1">Financeiro</h1>
      <div className="grid grid-cols-3 rounded-xl bg-segment p-1">
        {item(`/financeiro?m=${ym}`, "Resumo", tab === "resumo")}
        {item(`/despesas?m=${ym}`, "Despesas", tab === "despesas")}
        {item(`/financeiro?m=${year}`, "Ano", tab === "ano")}
      </div>
    </>
  );
}
