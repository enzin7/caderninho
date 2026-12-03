import { db, getSettings } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { toId } from "@/lib/format";
import { buildIcs, dateToDay, fullDay } from "@/lib/shipping";

/** Arquivo .ics da entrega: evento no dia de postagem (ou de entrega) com os lembretes da Config. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = toId((await params).id);
  const userId = await getUserId();
  if (!id || !userId) return new Response("Não encontrado", { status: 404 });
  const [sh, s] = await Promise.all([
    db.shipment.findFirst({ where: { id, customer: { userId } }, include: { customer: { select: { name: true } } } }),
    getSettings(userId),
  ]);
  if (!sh) return new Response("Não encontrado", { status: 404 });
  const items = await db.order.findMany({
    where: { saleId: sh.saleId, productId: { not: null } },
    select: { quantity: true, productName: true },
  });
  const ship = sh.kind === "SHIPPING";
  const when = sh.postDate ?? sh.dueDate ?? sh.createdAt;
  const day = dateToDay(when);
  const title = `${ship ? "Postar" : "Entregar"} pedido de ${sh.customer.name}`;
  const description = [
    ...items.map((i) => `${i.quantity}x ${i.productName}`),
    "",
    `Entrega: ${sh.methodName}`,
    sh.dueDate ? `Data de entrega: ${fullDay(dateToDay(sh.dueDate))}` : "",
  ]
    .filter((l, i, a) => l || a[i - 1])
    .join("\n");
  const ics = buildIcs({ uid: `envio-${sh.id}@caderninho`, day, title, description, reminders: s.reminderDays });
  return new Response(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="pedido-${sh.id}.ics"`,
    },
  });
}
