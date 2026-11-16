import Link from "next/link";

export default function MonthNav({
  path,
  prev,
  next,
  label,
  isCurrent,
}: {
  path: string;
  prev: string;
  next: string;
  label: string;
  isCurrent: boolean;
}) {
  return (
    <div className="flex items-center justify-between rounded-2xl bg-white p-1 shadow-sm">
      <Link href={`${path}?m=${prev}`} className="px-4 py-2 text-xl">
        ‹
      </Link>
      {/* só a 1ª letra: "capitalize" do CSS deixaria "Novembro De 2026" */}
      <span className="font-semibold first-letter:uppercase">{label}</span>
      {isCurrent ? (
        <span className="px-4 py-2 text-xl text-stone-200">›</span>
      ) : (
        <Link href={`${path}?m=${next}`} className="px-4 py-2 text-xl">
          ›
        </Link>
      )}
    </div>
  );
}
