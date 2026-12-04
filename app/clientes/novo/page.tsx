import { db, getSettings } from "@/lib/db";
import CustomerShippingFields from "@/components/CustomerShippingFields";
import { createCustomer } from "@/app/actions";
import { requireUser } from "@/lib/auth";
import ActionForm from "@/components/ActionForm";
import Submit from "@/components/Submit";
import CustomerTypePicker from "@/components/CustomerTypePicker";
import { BackBar, BottomBar } from "@/components/Header";

export const dynamic = "force-dynamic";

export default async function NovoCliente({
  searchParams,
}: {
  searchParams: Promise<{ nome?: string; tel?: string }>;
}) {
  const userId = await requireUser();
  const [{ nome = "", tel = "" }, customTypes, settings] = await Promise.all([
    searchParams,
    db.customCategory.findMany({
      where: { userId, kind: "CUSTOMER_TYPE" },
      select: { id: true, name: true, color: true },
      orderBy: { id: "asc" },
    }),
    getSettings(userId),
  ]);

  return (
    <ActionForm action={createCustomer} className="flex flex-col gap-4">
      <BackBar href="/" title="Novo cliente" />
      <div>
        <label className="label" htmlFor="c-name">
          Nome
        </label>
        <input id="c-name" name="name" className="input" defaultValue={nome} placeholder="Ex.: Ana Carolina" required />
      </div>
      <div>
        <label className="label" htmlFor="c-phone">
          WhatsApp com DDD <span className="font-normal text-muted">(opcional)</span>
        </label>
        <input
          id="c-phone"
          name="phone"
          className="input"
          inputMode="tel"
          placeholder="34 99999-9999"
          defaultValue={tel}
          autoComplete="tel-national"
        />
      </div>
      {!settings.shippingEnabled && (
        <div>
          <label className="label" htmlFor="c-address">
            Endereço <span className="font-normal text-muted">(opcional)</span>
          </label>
          <input
            id="c-address"
            name="address"
            className="input"
            placeholder="Ex.: Rua das Flores, 123 – Centro"
            autoComplete="street-address"
          />
        </div>
      )}
      <CustomerTypePicker initialCustoms={customTypes} />
      {settings.shippingEnabled && <CustomerShippingFields />}
      <BottomBar>
        <Submit className="btn flex-1">Cadastrar cliente</Submit>
      </BottomBar>
    </ActionForm>
  );
}
