import Link from "next/link";
import { IconBack, IconChevron } from "./Icons";

/** Pílula "‹ nov 2026 ›" que troca o mês pelo parâmetro ?m=YYYY-MM. */
export default function MonthNav({
  path,
  prev,
  next,
  start,
  isCurrent,
}: {
  path: string;
  prev: string;
  next: string;
  start: Date;
  isCurrent: boolean;
}) {
  const label = start
    .toLocaleDateString("pt-BR", { month: "short", year: "numeric", timeZone: "America/Sao_Paulo" })
    .replace(". de ", " ")
    .replace(" de ", " ");
  return (
    <div className="flex h-10 items-center rounded-xl border border-line bg-surface">
      <Link
        href={`${path}?m=${prev}`}
        aria-label="Mês anterior"
        className="flex h-full w-9 items-center justify-center"
      >
        <IconBack size={16} strokeWidth={2} />
      </Link>
      <span className="num text-[13px] font-semibold">{label}</span>
      {isCurrent ? (
        <span aria-hidden="true" className="flex h-full w-9 items-center justify-center text-on-dark">
          <IconChevron size={16} />
        </span>
      ) : (
        <Link
          href={`${path}?m=${next}`}
          aria-label="Próximo mês"
          className="flex h-full w-9 items-center justify-center"
        >
          <IconChevron size={16} />
        </Link>
      )}
    </div>
  );
}
