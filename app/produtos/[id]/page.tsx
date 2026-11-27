import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { brl, toId } from "@/lib/format";
import { monthRange } from "@/lib/month";
import { BackBar } from "@/components/Header";
import ProductForm from "@/components/ProductForm";

export const dynamic = "force-dynamic";

export default async function EditarProduto({ params }: { params: Promise<{ id: string }> }) {
  const id = toId((await params).id);
  if (!id) notFound();
  const userId = await requireUser();
  const r = monthRange();
  const [product, orders] = await Promise.all([
    db.product.findFirst({ where: { id, userId } }),
    db.order.findMany({
      where: { productId: id, product: { userId }, createdAt: { gte: r.start, lt: r.end } },
      select: { quantity: true, unitPrice: true },
    }),
  ]);
  if (!product) notFound();
  const units = orders.reduce((s, o) => s + o.quantity, 0);
  const revenue = orders.reduce((s, o) => s + o.quantity * o.unitPrice, 0);
  const month = r.label.split(" ")[0].slice(0, 3);

  return (
    <div className="flex flex-col gap-4">
      <BackBar href="/produtos" title="Editar produto" />
      <div className="grid grid-cols-2 gap-2">
        <div className="card rounded-[14px] p-3">
          <div className="text-xs text-muted">Vendidos em {month}</div>
          <div className="num mt-0.5 text-lg font-bold">{units} un</div>
        </div>
        <div className="card rounded-[14px] p-3">
          <div className="text-xs text-muted">Faturou em {month}</div>
          <div className="num mt-0.5 text-lg font-bold">{brl(revenue)}</div>
        </div>
      </div>
      <ProductForm
        product={{
          id: product.id,
          name: product.name,
          price: product.price,
          cost: product.cost,
          active: product.active,
        }}
      />
    </div>
  );
}
