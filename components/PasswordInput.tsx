"use client";

import { useState } from "react";
import { IconEye } from "./Icons";

/** Input de senha com botão de mostrar/ocultar. Usa `.input-wrap` como wrapper. */
export default function PasswordInput({
  wrapClassName,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { wrapClassName?: string }) {
  const [show, setShow] = useState(false);
  return (
    <span className={`input-wrap pr-1 ${wrapClassName ?? ""}`}>
      <input {...props} type={show ? "text" : "password"} />
      <button
        type="button"
        onClick={() => setShow(!show)}
        aria-label={show ? "Ocultar senha" : "Mostrar senha"}
        aria-pressed={show}
        className="flex h-11 w-11 shrink-0 items-center justify-center text-muted"
      >
        <IconEye />
      </button>
    </span>
  );
}
