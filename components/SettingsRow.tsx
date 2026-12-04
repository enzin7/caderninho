import Link from "next/link";
import { IconChevron } from "./Icons";

/** Linha de lista de Configurações: rótulo, valor à direita e seta. */
export default function SettingsRow({ href, label, value }: { href: string; label: string; value?: string }) {
  return (
    <Link href={href} className="flex min-h-12 items-center gap-2.5 px-3.5">
      <span className="flex-1 text-[15px]">{label}</span>
      {value && <span className="num text-sm text-muted">{value}</span>}
      <IconChevron size={16} className="text-on-dark" />
    </Link>
  );
}
