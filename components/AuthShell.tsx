import { Logo } from "./Header";

/** Moldura das telas de entrar e criar conta. */
export default function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: React.ReactNode;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-[calc(100dvh-10rem)] flex-col pt-2">
      <Logo className="text-lg" />
      <div className="mt-16">
        <h1 className="font-display text-[40px] leading-[1.04] font-bold tracking-[-0.04em]">{title}</h1>
        <p className="mt-3.5 text-base leading-normal text-ink-2">{subtitle}</p>
      </div>
      <div className="mt-10 flex flex-col gap-3">{children}</div>
      <p className="mt-auto pt-10 text-center text-xs text-muted">Um produto JESH.</p>
    </div>
  );
}
