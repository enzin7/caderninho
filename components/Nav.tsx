"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/", label: "Clientes", icon: "👥" },
  { href: "/produtos", label: "Produtos", icon: "🍫" },
  { href: "/cobranca", label: "Cobrança", icon: "📲" },
  { href: "/despesas", label: "Despesas", icon: "🧾" },
  { href: "/financeiro", label: "Financeiro", icon: "💰" },
  { href: "/relatorios", label: "Relatórios", icon: "📊" },
];

export default function Nav() {
  const path = usePathname();
  if (path === "/login") return null;
  return (
    <>
      <Link
        href="/config"
        aria-label="Configurações"
        className={`fixed top-4 right-4 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white text-lg shadow-sm ${
          path === "/config" ? "ring-2 ring-choco" : ""
        }`}
      >
        ⚙️
      </Link>
      <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-stone-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <div className="mx-auto grid max-w-lg grid-cols-6">
          {items.map((i) => {
            const active = i.href === "/" ? path === "/" || path.startsWith("/clientes") : path.startsWith(i.href);
            return (
              <Link
                key={i.href}
                href={i.href}
                className={`flex flex-col items-center py-2.5 text-[10px] font-medium ${active ? "text-choco" : "text-stone-400"}`}
              >
                <span className={`text-xl ${active ? "" : "opacity-60 grayscale"}`}>{i.icon}</span>
                {i.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
