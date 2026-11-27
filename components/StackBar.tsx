import { brl } from "@/lib/format";

export type StackItem = { key: string; label: string; color: string; value: number };

/** Barra empilhada (maior primeiro) + legenda com valor; `columns` = legenda em 2 colunas (Despesas). */
export default function StackBar({ items, columns = false }: { items: StackItem[]; columns?: boolean }) {
  const sum = items.reduce((s, i) => s + i.value, 0);
  const list = items.filter((i) => i.value > 0).sort((a, b) => b.value - a.value);
  if (!sum) return null;
  return (
    <>
      <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-[5px]">
        {list.map((i) => (
          <div key={i.key} style={{ width: `${(i.value / sum) * 100}%`, background: i.color }} />
        ))}
      </div>
      {columns ? (
        <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[13px]">
          {list.map((i) => (
            <span key={i.key} className="flex min-w-0 items-center gap-1.5">
              <span className="h-2 w-2 shrink-0 rounded-[2px] ring-1 ring-ink/10" style={{ background: i.color }} />
              <span className="truncate">{i.label}</span>
              <span className="num ml-auto font-semibold">{brl(i.value).replace(/,00$/, "")}</span>
            </span>
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {list.map((i) => (
            <div key={i.key} className="flex items-center gap-2 text-sm">
              <span className="h-2.5 w-2.5 shrink-0 rounded-[2px] ring-1 ring-ink/10" style={{ background: i.color }} />
              <span className="flex-1">{i.label}</span>
              <span className="num text-[13px] text-muted">{Math.round((i.value / sum) * 100)}%</span>
              <span className="num w-24 text-right font-semibold">{brl(i.value)}</span>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
