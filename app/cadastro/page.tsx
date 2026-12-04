import Link from "next/link";
import { signup } from "../actions";
import ActionForm from "@/components/ActionForm";
import Submit from "@/components/Submit";
import AuthShell from "@/components/AuthShell";
import PasswordInput from "@/components/PasswordInput";

export default function Cadastro() {
  return (
    <AuthShell
      title="Crie seu caderninho."
      subtitle="Anote cada venda em dois toques e cobre no fim do mês com PIX pronto."
    >
      <ActionForm action={signup} className="flex flex-col gap-3">
        <div>
          <label htmlFor="name" className="label">
            Nome do seu negócio
          </label>
          <input
            id="name"
            name="name"
            autoComplete="organization"
            placeholder="Ex.: Brownies da Ana"
            className="input h-13 rounded-[14px]"
            required
          />
        </div>
        <div>
          <label htmlFor="email" className="label">
            E-mail
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="voce@email.com"
            className="input h-13 rounded-[14px]"
            required
          />
        </div>
        <div>
          <label htmlFor="password" className="label">
            Senha <span className="font-normal text-muted">(mínimo 8 caracteres)</span>
          </label>
          <PasswordInput
            id="password"
            name="password"
            autoComplete="new-password"
            minLength={8}
            wrapClassName="h-13 rounded-[14px]"
            required
          />
        </div>
        <Submit className="btn mt-1">Criar conta</Submit>
      </ActionForm>
      <p className="text-center text-sm text-muted">
        Já tem conta?{" "}
        <Link href="/login" className="font-semibold text-accent">
          Entrar
        </Link>
      </p>
    </AuthShell>
  );
}
