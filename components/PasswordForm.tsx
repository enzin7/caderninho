"use client";

import { useState } from "react";
import { changePassword } from "@/app/actions";
import ActionForm from "./ActionForm";
import Submit from "./Submit";
import { BottomBar } from "./Header";
import { IconCheck, IconEye } from "./Icons";

/** Senha atual + nova + confirmação, com as regras marcando enquanto digita. */
export default function PasswordForm() {
  const [v, setV] = useState({ current: "", next: "", confirm: "" });
  const [show, setShow] = useState(false);
  const rules: [boolean, string][] = [
    [v.next.length >= 8, "Pelo menos 8 caracteres"],
    [!!v.next && v.next !== v.current, "Diferente da senha atual"],
    [!!v.next && v.next === v.confirm, "Confirmação igual à nova senha"],
  ];
  const ok = !!v.current && rules.every((r) => r[0]);

  const field = (name: keyof typeof v, label: string, auto: string) => (
    <div>
      <label className="label" htmlFor={`pw-${name}`}>
        {label}
      </label>
      <span className="input-wrap pr-1">
        <input
          id={`pw-${name}`}
          name={name}
          type={show ? "text" : "password"}
          autoComplete={auto}
          value={v[name]}
          onChange={(e) => setV({ ...v, [name]: e.target.value })}
        />
        <button
          type="button"
          onClick={() => setShow(!show)}
          aria-label={show ? "Ocultar senha" : "Mostrar senha"}
          aria-pressed={show}
          className="flex h-11 w-11 items-center justify-center text-muted"
        >
          <IconEye />
        </button>
      </span>
    </div>
  );

  return (
    <ActionForm action={changePassword} className="flex flex-col gap-4">
      {field("current", "Senha atual", "current-password")}
      {field("next", "Nova senha", "new-password")}
      {field("confirm", "Confirmar nova senha", "new-password")}
      <ul className="card flex flex-col gap-2.5 p-3.5" aria-live="polite">
        {rules.map(([pass, text]) => (
          <li key={text} className={`flex items-center gap-2.5 text-sm ${pass ? "text-ink" : "text-muted"}`}>
            <span
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                pass ? "bg-accent text-on-accent" : "bg-subtle text-on-dark"
              }`}
            >
              <IconCheck size={12} strokeWidth={3} />
            </span>
            {text}
            <span className="sr-only">{pass ? "(ok)" : "(falta)"}</span>
          </li>
        ))}
      </ul>
      <p className="text-xs leading-snug text-muted">Ao salvar, você sai da conta nos outros aparelhos.</p>
      <BottomBar>
        <Submit className={`btn flex-1 ${ok ? "" : "bg-on-dark"}`}>Salvar nova senha</Submit>
      </BottomBar>
    </ActionForm>
  );
}
