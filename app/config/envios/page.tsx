import { redirect } from "next/navigation";
import { db, getSettings } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { BackBar } from "@/components/Header";
import ShippingSettingsForm from "@/components/ShippingSettingsForm";

export const dynamic = "force-dynamic";

export default async function ConfigEnvios() {
  const userId = await requireUser();
  const [s, methods] = await Promise.all([
    getSettings(userId),
    db.deliveryMethod.findMany({
      where: { userId },
      orderBy: [{ sort: "asc" }, { id: "asc" }],
      select: { id: true, name: true, kind: true, active: true },
    }),
  ]);
  if (!s.shippingEnabled) redirect("/config");
  return (
    <div className="flex flex-col gap-3.5">
      <BackBar href="/config" title="Envios" />
      <p className="text-[13px] leading-normal text-muted">
        Com envios ligados, os pedidos ganham forma de entrega, endereço, data de postagem e lembretes.
      </p>
      <ShippingSettingsForm
        methods={methods}
        originCep={s.originCep}
        bufferDays={s.bufferDays}
        reminderDays={s.reminderDays}
        askFullName={s.askFullName}
        askDocument={s.askDocument}
      />
    </div>
  );
}
