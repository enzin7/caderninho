import { db } from "@/lib/db";
import CustomerSearch from "@/components/CustomerSearch";

export const dynamic = "force-dynamic";

export default async function Clientes() {
  const customers = await db.customer.findMany({
    orderBy: { name: "asc" },
    include: { orders: { where: { paidAt: null }, select: { quantity: true, unitPrice: true } } },
  });
  const list = customers.map((c) => ({
    id: c.id,
    name: c.name,
    phone: c.phone,
    type: c.type,
    open: c.orders.reduce((s, o) => s + o.quantity * o.unitPrice, 0),
  }));
  return (
    <>
      <h1 className="mb-4 text-2xl font-bold">Clientes</h1>
      <CustomerSearch customers={list} />
    </>
  );
}
