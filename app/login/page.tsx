import Link from "next/link";
import { login } from "../actions";
import ActionForm from "@/components/ActionForm";
import Submit from "@/components/Submit";
import AuthShell from "@/components/AuthShell";
import PasswordInput from "@/components/PasswordInput";

export default async function Login({ searchParams }: { searchParams: Promise<{ suspensa?: string }> }) {
  const { suspensa } = await searchParams;
  return (
    <AuthShell
      title={
        <>
          Seu fiado,
          <br />
          em dia.
        </>
      }
      subtitle="Entre para anotar vendas e cobrar seus clientes pelo WhatsApp."
    >
      {suspensa && (
        <div className="rounded-[14px] bg-danger-soft px-4 py-3 text-sm font-medium text-danger">
          Conta suspensa por falta de pagamento. Entre em contato para regularizar.
        </div>
      )}
      <ActionForm action={login} className="flex flex-col gap-3">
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
            Senha
          </label>
          <PasswordInput
            id="password"
            name="password"
            autoComplete="current-password"
            wrapClassName="h-13 rounded-[14px]"
            required
          />
        </div>
        <Submit className="btn-dark mt-1">Entrar</Submit>
      </ActionForm>
      <p className="text-center text-sm text-muted">
        Ainda não tem conta?{" "}
        <Link href="/cadastro" className="font-semibold text-accent">
          Criar meu caderninho
        </Link>
      </p>
    </AuthShell>
  );
}
