import Link from "next/link";
import { cookies } from "next/headers";
import { db, getSettings } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { initials } from "@/lib/format";
import { normalizePixKey } from "@/lib/pix";
import { THEME_COOKIE, isTheme } from "@/lib/theme";
import { logout } from "@/app/actions";
import Submit from "@/components/Submit";
import ActionForm from "@/components/ActionForm";
import SettingsRow from "@/components/SettingsRow";
import { ShippingToggle, ThemePicker } from "@/components/SettingsControls";
import { BackBar } from "@/components/Header";

export const dynamic = "force-dynamic";

/** tipo da chave PIX para mostrar na lista ("Celular", "CPF"...) */
function pixKind(key: string) {
  if (!key) return "Não configurada";
  const k = normalizePixKey(key);
  if (k.includes("@")) return "E-mail";
  if (k.startsWith("+")) return "Celular";
  if (/^\d{11}$/.test(k)) return "CPF";
  if (/^\d{14}$/.test(k)) return "CNPJ";
  return "Aleatória";
}

export default async function Config() {
  const userId = await requireUser();
  const [user, s, themeCookie] = await Promise.all([
    db.user.findUniqueOrThrow({ where: { id: userId }, select: { name: true, city: true, theme: true } }),
    getSettings(userId),
    cookies().then((c) => c.get(THEME_COOKIE)?.value),
  ]);
  const theme = isTheme(themeCookie) ? themeCookie : isTheme(user.theme) ? user.theme : "system";

  return (
    <div className="flex flex-col gap-3.5">
      <BackBar href="/" title="Configurações" />

      <div className="card flex items-center gap-3 px-3.5 py-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-ink font-display text-base font-bold text-paper">
          {initials(user.name)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-base font-semibold">{user.name}</span>
          <span className="block truncate text-xs text-muted">{user.city || "Cidade não informada"}</span>
        </span>
        <Link href="/config/perfil" className="text-[13px] font-semibold text-accent">
          Editar
        </Link>
      </div>

      <h2 className="section-title -mb-2 mt-1">Vendas</h2>
      <div className="card rows overflow-hidden">
        <SettingsRow href="/config/pix" label="Chave PIX" value={pixKind(s.pixKey)} />
        <SettingsRow href="/config/mensagem" label="Mensagens de cobrança" />
        <ShippingToggle enabled={s.shippingEnabled} />
      </div>

      <h2 className="section-title -mb-2 mt-1">Aparência</h2>
      <ThemePicker initial={theme} />

      <h2 className="section-title -mb-2 mt-1">Conta</h2>
      <div className="card rows overflow-hidden">
        <SettingsRow href="/config/perfil" label="Editar perfil" />
        <SettingsRow href="/config/senha" label="Alterar senha" />
        <SettingsRow href="/avaliacao" label="Avaliar o app" />
        <div className="flex min-h-12 items-center gap-2.5 px-3.5">
          <span className="flex-1 text-[15px]">Plano</span>
          <span className="text-sm text-muted">Grátis</span>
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
