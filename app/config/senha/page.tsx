import { requireUser } from "@/lib/auth";
import { BackBar } from "@/components/Header";
import PasswordForm from "@/components/PasswordForm";

export const dynamic = "force-dynamic";

export default async function AlterarSenha() {
  await requireUser();
  return (
    <div className="flex flex-col gap-4">
      <BackBar href="/config" title="Alterar senha" />
      <PasswordForm />
    </div>
  );
}
