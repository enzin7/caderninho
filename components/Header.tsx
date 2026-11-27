import Link from "next/link";
import { IconBack } from "./Icons";

/** Marca "caderninho." do topo das telas principais. */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`logo ${className}`}>
      caderninho<span className="text-accent">.</span>
    </span>
  );
}

/** Topo das telas principais: marca + algo à direita (botão, mês). */
export function TopBar({ right }: { right?: React.ReactNode }) {
  return (
    <div className="flex h-11 items-center justify-between">
      <Logo />
      {right}
    </div>
  );
}

/** Topo das telas internas: voltar + título (+ ações à direita). */
export function BackBar({ href, title, right }: { href: string; title?: string; right?: React.ReactNode }) {
  return (
    <div className="flex h-11 items-center gap-3">
      <Link href={href} aria-label="Voltar" className="icon-btn">
        <IconBack />
      </Link>
      {title && <span className="text-[15px] font-semibold">{title}</span>}
      <span className="flex-1" />
      {right}
    </div>
  );
}

/** Barra fixa no rodapé das telas de formulário (botão principal). */
export function BottomBar({ children }: { children: React.ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-paper px-5 pt-3 pb-[max(1.75rem,env(safe-area-inset-bottom))]">
      <div className="mx-auto flex max-w-lg gap-2.5">{children}</div>
    </div>
  );
}
