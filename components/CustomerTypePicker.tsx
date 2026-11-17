import { CUSTOMER_TYPES, type CustomerType } from "@/lib/format";

/** Escolha do vínculo do cliente (radio). Sem `defaultValue`, obriga a escolher. */
export default function CustomerTypePicker({ defaultValue }: { defaultValue?: CustomerType }) {
  return (
    <fieldset>
      <legend className="label">Vínculo</legend>
      <div className="grid grid-cols-2 gap-2">
        {(Object.keys(CUSTOMER_TYPES) as CustomerType[]).map((t, i, all) => (
          // quantidade ímpar: o último ocupa a linha inteira
          <label key={t} className={`cursor-pointer ${all.length % 2 && i === all.length - 1 ? "col-span-2" : ""}`}>
            <input
              type="radio"
              name="type"
              value={t}
              required
              defaultChecked={t === defaultValue}
              className="peer sr-only"
            />
            <span className="block rounded-xl border-2 border-stone-200 bg-white px-3 py-2.5 text-center text-sm font-semibold peer-checked:border-choco peer-checked:bg-amber-50 peer-focus-visible:ring-2 peer-focus-visible:ring-amber-200">
              {CUSTOMER_TYPES[t].label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
