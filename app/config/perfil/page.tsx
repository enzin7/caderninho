import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { initials } from "@/lib/format";
import { saveProfile } from "@/app/actions";
import ActionForm from "@/components/ActionForm";
import Submit from "@/components/Submit";
import { BackBar, BottomBar } from "@/components/Header";

export const dynamic = "force-dynamic";

function Field({ id, label, ...p }: { id: string; label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <input id={id} className="input" {...p} />
    </div>
  );
}

export default async function EditarPerfil() {
  const userId = await requireUser();
  const user = await db.user.findUniqueOrThrow({
    where: { id: userId },
    select: { name: true, ownerName: true, email: true, city: true },
  });
  return (
    <ActionForm action={saveProfile} className="flex flex-col gap-4">
      <BackBar href="/config" title="Editar perfil" />
      <div className="flex justify-center py-2">
        <span className="flex h-20 w-20 items-center justify-center rounded-3xl bg-ink font-display text-[28px] font-bold text-paper">
          {initials(user.name)}
        </span>
      </div>
      <h2 className="section-title -mb-2">Você</h2>
      <Field id="pf-owner" name="ownerName" label="Nome" defaultValue={user.ownerName} autoComplete="name" />
      <Field
        id="pf-email"
        name="email"
        type="email"
        label="E-mail"
        defaultValue={user.email}
        autoComplete="email"
        required
      />
      <h2 className="section-title -mb-2">Sua loja</h2>
      <Field
        id="pf-store"
        name="name"
        label="Nome da loja"
        defaultValue={user.name}
        autoComplete="organization"
        required
      />
      <Field id="pf-city" name="city" label="Cidade" defaultValue={user.city} placeholder="Ex.: Uberlândia, MG" />
      <BottomBar>
        <Submit className="btn flex-1">Salvar</Submit>
      </BottomBar>
    </ActionForm>
  );
}
