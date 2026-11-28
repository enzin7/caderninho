import { getCustomerTypeInfo, type CustomCatInfo } from "@/lib/format";

export default function CustomerTypeBadge({ type, customs = [] }: { type: string; customs?: CustomCatInfo[] }) {
  const { label, badgeClass } = getCustomerTypeInfo(type, customs);
  return <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${badgeClass}`}>{label}</span>;
}
