import { notFound, redirect } from "next/navigation";
import { db, getSettings } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { toId } from "@/lib/format";
import { BackBar } from "@/components/Header";
import ShippedOrderForm from "@/components/ShippedOrderForm";

export const dynamic = "force-dynamic";

/** Novo pedido com entrega: os itens vêm do carrinho da tela do cliente (?i=produto:qtd,...). */
export default async function PedidoComEntrega({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ i?: string }>;
}) {
  const id = toId((await params).id);
  if (!id) notFound();
  const userId = await requireUser();
  const { i = "" } = await searchParams;
  const wanted = i
    .split(",")
    .map((x) => x.split(":"))
    .map(([p, q]) => ({ productId: toId(p), quantity: Math.floor(Number(q)) }))
    .filter((x): x is { productId: number; quantity: number } => !!x.productId && x.quantity > 0);

  const [customer, products, methods, s] = await Promise.all([
    db.customer.findFirst({ where: { id, userId } }),
    db.product.findMany({ where: { userId, id: { in: wanted.map((w) => w.productId) } } }),
    db.deliveryMethod.findMany({
      where: { userId, active: true },
      orderBy: [{ sort: "asc" }, { id: "asc" }],
      select: { id: true, name: true, kind: true },
    }),
    getSettings(userId),
  ]);
  if (!customer) notFound();
  if (!s.shippingEnabled || !methods.length || !wanted.length) redirect(`/clientes/${id}`);
  const byId = new Map(products.map((p) => [p.id, p] as const));
  const items = wanted
    .filter((w) => byId.has(w.productId))
    .map((w) => ({ ...w, name: byId.get(w.productId)!.name, price: byId.get(w.productId)!.price }));

  return (
    <div className="flex flex-col gap-3.5">
      <BackBar href={`/clientes/${id}`} title="Novo pedido" />
      <ShippedOrderForm
        customer={{
          id: customer.id,
          name: customer.name,
          fullName: customer.fullName,
          document: customer.document,
          cep: customer.cep,
          street: customer.street,
          number: customer.number,
          district: customer.district,
          city: customer.city,
          uf: customer.uf,
        }}
        items={items}
        methods={methods}
        settings={{
          bufferDays: s.bufferDays,
          reminderDays: s.reminderDays,
          askFullName: s.askFullName,
          askDocument: s.askDocument,
        }}
      />
    </div>
  );
}
