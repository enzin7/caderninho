"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconBox, IconSend, IconUsers, IconWallet } from "./Icons";

const items = [
  { href: "/", label: "Clientes", Icon: IconUsers },
  { href: "/cobranca", label: "Cobrança", Icon: IconSend },
  { href: "/produtos", label: "Produtos", Icon: IconBox },
  { href: "/financeiro", label: "Financeiro", Icon: IconWallet },
];

/** telas com barra de ação própria no rodapé (ou fora do app) ficam sem a navegação */
const hidden = (p: string) =>
  p === "/login" ||
  p === "/cadastro" ||
  p === "/despesas/nova" ||
  p.startsWith("/clientes/") ||
  /^\/produtos\/.+/.test(p);

export default function Nav() {
  const path = usePathname();
  if (hidden(path)) return null;
  return (
    <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-white pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto grid h-16 max-w-lg grid-cols-4">
        {items.map(({ href, label, Icon }) => {
          const active =
            href === "/"
              ? path === "/" || path === "/config"
              : href === "/financeiro"
                ? path.startsWith("/financeiro") || path.startsWith("/despesas")
                : path.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex flex-col items-center justify-center gap-1 text-[11px] ${
                active ? "font-semibold text-ink" : "font-medium text-faint"
              }`}
            >
              <Icon size={22} />
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
