import { CUSTOMER_TYPES, type CustomerType } from "@/lib/format";

export default function CustomerTypeBadge({ type }: { type: CustomerType }) {
  const t = CUSTOMER_TYPES[type];
  return <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${t.color}`}>{t.label}</span>;
}
