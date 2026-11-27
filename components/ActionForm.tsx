"use client";

import { createContext, useContext, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import { OFFLINE_MSG, toast, toastResult, type ActionResult } from "@/lib/action";

const PendingCtx = createContext<boolean | null>(null);
/** `true` enquanto o ActionForm em volta está enviando (null fora de um ActionForm). */
export const useActionPending = () => useContext(PendingCtx);

/** Foca o campo com erro e marca em vermelho (aria-invalid) até a pessoa mexer nele. */
function markInvalid(form: HTMLFormElement, name: string) {
  const item = form.elements.namedItem(name);
  const el = item instanceof RadioNodeList ? (item[0] as HTMLElement | undefined) : (item as HTMLElement | null);
  if (!el) return;
  // radio (ex.: vínculo) fica escondido: marca o grupo inteiro
  const target = el instanceof HTMLInputElement && el.type === "radio" ? (el.closest("fieldset") ?? el) : el;
  target.setAttribute("aria-invalid", "true");
  const clear = () => target.removeAttribute("aria-invalid");
  target.addEventListener("input", clear, { once: true });
  target.addEventListener("change", clear, { once: true });
  target.scrollIntoView({ block: "center", behavior: "smooth" });
  el.focus({ preventScroll: true });
}

/**
 * Formulário que chama uma server action que devolve ActionResult e mostra o aviso
 * de sucesso/erro. Só limpa os campos com sucesso e `resetOnSuccess` (erro mantém o
 * que foi digitado). Se a ação devolver `redirectTo`, navega para lá.
 */
export default function ActionForm({
  action,
  resetOnSuccess = false,
  className,
  id,
  children,
}: {
  action: (fd: FormData) => Promise<ActionResult>;
  resetOnSuccess?: boolean;
  className?: string;
  /** para um botão de fora (atributo `form`) enviar este formulário */
  id?: string;
  children?: React.ReactNode;
}) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const ref = useRef<HTMLFormElement>(null);

  return (
    <form
      ref={ref}
      id={id}
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        if (pending) return;
        const fd = new FormData(e.currentTarget);
        start(async () => {
          let r: ActionResult;
          try {
            r = await action(fd);
          } catch {
            toast(OFFLINE_MSG, "error");
            return;
          }
          toastResult(r);
          if (!r.ok && r.field && ref.current) markInvalid(ref.current, r.field);
          if (r.ok && resetOnSuccess) ref.current?.reset();
          if (r.redirectTo) router.push(r.redirectTo);
        });
      }}
    >
      <PendingCtx.Provider value={pending}>{children}</PendingCtx.Provider>
    </form>
  );
}
