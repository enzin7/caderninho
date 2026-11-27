import { db, getSettings } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { initials } from "@/lib/format";
import { logout, saveSettings } from "@/app/actions";
import Submit from "@/components/Submit";
import ActionForm from "@/components/ActionForm";
import TemplateEditor from "@/components/TemplateEditor";
import { BackBar } from "@/components/Header";

export const dynamic = "force-dynamic";

function Row({
  label,
  name,
  defaultValue,
  placeholder,
  last,
}: {
  label: string;
  name: string;
  defaultValue: string;
  placeholder: string;
  last?: boolean;
}) {
  return (
    <label className={`flex min-h-12 items-center gap-2.5 px-3.5 ${last ? "" : "border-b border-line-2"}`}>
      <span className="w-16 shrink-0 text-[15px]">{label}</span>
      <input
        name={name}
        defaultValue={defaultValue}
        placeholder={placeholder}
        className="min-w-0 flex-1 bg-transparent py-3 text-right text-sm text-ink-2 outline-none placeholder:text-faint aria-[invalid=true]:text-danger"
      />
    </label>
  );
}

export default async function Config() {
  const userId = await requireUser();
  const [user, s] = await Promise.all([
    db.user.findUniqueOrThrow({ where: { id: userId }, select: { name: true, email: true } }),
    getSettings(userId),
  ]);
  return (
    <div className="flex flex-col gap-3.5">
      <BackBar href="/" title="Configurações" />
      <ActionForm action={saveSettings} className="flex flex-col gap-3.5">
        <label className="card flex items-center gap-3 px-3.5 py-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-ink font-display text-base font-bold text-white">
            {initials(user.name)}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs text-muted">Nome do negócio</span>
            <input
              name="name"
              defaultValue={user.name}
              required
              className="w-full bg-transparent text-base font-semibold outline-none"
            />
          </span>
        </label>

        <h2 className="section-title -mb-2">Recebimento PIX</h2>
        <div className="card overflow-hidden">
          <Row label="Chave" name="pixKey" defaultValue={s.pixKey} placeholder="CPF, celular, e-mail ou aleatória" />
          <Row label="Titular" name="pixName" defaultValue={s.pixName} placeholder="Como aparece no banco" />
          <Row label="Cidade" name="pixCity" defaultValue={s.pixCity} placeholder="Ex.: Uberlândia" last />
        </div>

        <h2 className="section-title -mb-2">Mensagem de cobrança</h2>
        <TemplateEditor defaultValue={s.template} />

        <Submit className="btn">Salvar configurações</Submit>
      </ActionForm>

      <h2 className="section-title -mb-2">Conta</h2>
      <div className="card overflow-hidden">
        <div className="flex min-h-12 items-center gap-2.5 border-b border-line-2 px-3.5">
          <span className="text-[15px]">E-mail</span>
          <span className="min-w-0 flex-1 truncate text-right text-sm text-muted">{user.email}</span>
        </div>
        <ActionForm action={logout}>
          <Submit className="flex min-h-12 w-full items-center px-3.5 text-[15px] font-medium text-danger">
            Sair da conta
          </Submit>
        </ActionForm>
      </div>
    </div>
  );
}
