import { CUSTOMER_TYPES, type CustomerType } from "@/lib/format";

/** Escolha do vínculo do cliente (radio em chips). Sem `defaultValue`, nada vem marcado e o servidor exige a escolha. */
export default function CustomerTypePicker({ defaultValue }: { defaultValue?: CustomerType }) {
  return (
    <fieldset>
      <legend className="label">Vínculo</legend>
      <div className="flex flex-wrap gap-2">
        {(Object.keys(CUSTOMER_TYPES) as CustomerType[]).map((t) => (
          <label key={t} className="cursor-pointer">
            <input type="radio" name="type" value={t} defaultChecked={t === defaultValue} className="peer sr-only" />
            <span className="flex h-10 items-center rounded-full border border-line bg-white px-3.5 text-sm font-medium text-ink-2 peer-checked:border-ink peer-checked:bg-ink peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-ink/30">
              {CUSTOMER_TYPES[t].label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
