"use client";

import { useActionState } from "react";
import { login } from "../actions";

export default function Login() {
  const [error, action, pending] = useActionState(login, null);
  return (
    <form action={action} className="mt-24 space-y-4 text-center">
      <div className="text-6xl">🍫</div>
      <h1 className="text-2xl font-bold">Brownie Fiado</h1>
      <input name="password" type="password" placeholder="Senha" className="input text-center" autoFocus />
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button className="btn w-full" disabled={pending}>
        Entrar
      </button>
    </form>
  );
}
