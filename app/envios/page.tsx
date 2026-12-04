import Link from "next/link";
import { db, getSettings } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { dateToDay, daysFromToday, todayDay } from "@/lib/shipping";
import { TopBar } from "@/components/Header";
import ShipmentRow, { type Row } from "@/components/ShipmentRow";

export const dynamic = "force-dynamic";

const WEEK = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

export default async function Envios() {
  const userId = await requireUser();
  const s = await getSettings(userId);
  if (!s.shippingEnabled)
    return (
      <div className="flex flex-col gap-4">
        <TopBar />
        <h1 className="h1">Próximas postagens</h1>
        <div className="card p-5 text-center text-sm text-muted">
          Ligue <b>Faço envios</b> nas{" "}
          <Link href="/config" className="font-semibold text-accent underline">
            Configurações
          </Link>{" "}
          para controlar entregas e postagens.
        </div>
      </div>
    );

  const shipments = await db.shipment.findMany({
    where: { customer: { userId }, status: { notIn: ["POSTADO", "ENTREGUE", "CANCELADO"] } },
    include: { customer: { select: { id: true, name: true } } },
  });
  const orders = await db.order.findMany({
    where: { saleId: { in: shipments.map((x) => x.saleId) }, productId: { not: null } },
    select: { saleId: true, quantity: true, productName: true },
  });

  const today = todayDay();
  const rows: (Row & { day: string; diff: number })[] = shipments
    .map((x) => {
      const d = x.postDate ?? x.dueDate ?? x.createdAt;
      const day = dateToDay(d);
      const items = orders.filter((o) => o.saleId === x.saleId);
      const what =
        items.length === 1
          ? `${items[0].quantity}x ${items[0].productName}`
          : `${items.reduce((n, o) => n + o.quantity, 0)} itens`;
      const due = x.dueDate ? dateToDay(x.dueDate) : null;
      return {
        id: x.id,
        customerId: x.customer.id,
        name: x.customer.name,
        desc: [what, x.methodName, due && x.kind === "SHIPPING" ? `entrega ${due.slice(8)}/${due.slice(5, 7)}` : null]
          .filter(Boolean)
          .join(" · "),
        dd: day.slice(8),
        wd: WEEK[new Date(`${day}T12:00:00-03:00`).getUTCDay()],
        kind: x.kind,
        status: x.status,
        trackingCode: x.trackingCode,
        day,
        diff: daysFromToday(day),
      };
    })
    .sort((a, b) => a.day.localeCompare(b.day));

  const groups = [
    { title: "Atrasado", tone: "text-danger", rows: rows.filter((r) => r.day < today) },
    { title: "Hoje", tone: "text-accent", rows: rows.filter((r) => r.day === today) },
    { title: "Esta semana", tone: "text-ink", rows: rows.filter((r) => r.diff >= 1 && r.diff <= 6) },
    { title: "Próximas", tone: "text-muted", rows: rows.filter((r) => r.diff > 6) },
  ].filter((g) => g.rows.length);
  const late = groups.find((g) => g.title === "Atrasado")?.rows.length ?? 0;

  return (
    <div className="flex flex-col gap-3.5">
      <TopBar />
      <div>
        <h1 className="h1">Próximas postagens</h1>
        <div className="mt-0.5 text-[13px] text-muted">
          {rows.length} {rows.length === 1 ? "pedido para postar" : "pedidos para postar"}
          {late > 0 && ` · ${late} ${late === 1 ? "atrasado" : "atrasados"}`}
        </div>
      </div>

      {rows.length === 0 && (
        <p className="card p-5 text-center text-sm text-muted">
          Nada para postar. Os pedidos com entrega aparecem aqui pela data de postagem.
        </p>
      )}

      {groups.map((g) => (
        <section key={g.title} className="flex flex-col gap-2">
          <h2 className={`ml-1 mt-1 text-xs font-semibold tracking-[.04em] uppercase ${g.tone}`}>{g.title}</h2>
          {g.rows.map((r) => (
            <ShipmentRow key={r.id} row={r} tone={g.tone} />
          ))}
        </section>
      ))}
    </div>
  );
}
