import { notFound } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { getBills } from "@/lib/billing";
import { brl, fmtDate, METHODS, prettyPhone, toId, waLink } from "@/lib/format";
import { deleteCustomer, deleteOrder, updateCustomer } from "@/app/actions";
import PayButton from "@/components/PayButton";
import SendBill from "@/components/SendBill";
import Submit from "@/components/Submit";
import AddOrder from "@/components/AddOrder";
import CustomerTypeBadge from "@/components/CustomerTypeBadge";
import CustomerTypePicker from "@/components/CustomerTypePicker";
import ActionForm from "@/components/ActionForm";

export const dynamic = "force-dynamic";

export default async function Cliente({ params }: { params: Promise<{ id: string }> }) {
  const id = toId((await params).id);
  if (!id) notFound();
  const [customer, products, bills] = await Promise.all([
    db.customer.findUnique({
      where: { id },
      include: {
        orders: { where: { paidAt: null }, orderBy: { createdAt: "desc" } },
        payments: { orderBy: { paidAt: "desc" }, take: 50, include: { orders: true } },
      },
    }),
    db.product.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    getBills(id),
  ]);
  if (!customer) notFound();

  const open = customer.orders;
  const bill = bills[0];

  return (
    <div className="space-y-4">
      <Link href="/" className="text-sm text-stone-500">
        ‹ Clientes
      </Link>
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          {customer.name} <CustomerTypeBadge type={customer.type} />
        </h1>
        {customer.phone ? (
          <a href={waLink(customer.phone)} className="text-sm text-stone-500 underline">
            {prettyPhone(customer.phone)}
          </a>
        ) : (
          <span className="text-sm text-stone-400 italic">Sem WhatsApp</span>
        )}
      </div>

      <AddOrder customerId={customer.id} products={products.map((p) => ({ id: p.id, name: p.name, price: p.price }))} />

      <section className="card">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-bold">Em aberto</h2>
          <span className="text-lg font-bold">{brl(bill?.total ?? 0)}</span>
        </div>
        {open.length === 0 && <p className="text-sm text-stone-400">Nada pendente 🎉</p>}
        <ul className="divide-y divide-stone-100">
          {open.map((o) => (
            <li key={o.id} className="flex items-center justify-between py-2">
              <div>
                <div className="font-medium">
                  {o.quantity}x {o.productName}
                </div>
                <div className="text-xs text-stone-400">
                  {fmtDate(o.createdAt)} · {brl(o.unitPrice * o.quantity)}
                </div>
              </div>
              <ActionForm action={deleteOrder}>
                <input type="hidden" name="id" value={o.id} />
                <Submit className="px-2 text-stone-400" confirm="Remover este item?">
                  ✕
                </Submit>
              </ActionForm>
            </li>
          ))}
        </ul>
        {bill && (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <SendBill waUrl={bill.waUrl} pix={bill.pix} className="btn-wa">
              Cobrar
            </SendBill>
            <PayButton customerId={customer.id} name={customer.name} total={bill.total} />
          </div>
        )}
        {bill && !customer.phone && (
          <p className="mt-2 text-xs text-stone-400">
            Sem WhatsApp cadastrado: o Cobrar abre o WhatsApp para você escolher o contato.
          </p>
        )}
      </section>

      {customer.payments.length > 0 && (
        <details className="card">
          <summary className="cursor-pointer font-bold">Pagamentos ({customer.payments.length})</summary>
          <ul className="mt-2 divide-y divide-stone-100 text-sm">
            {customer.payments.map((p) => (
              <li key={p.id} className="py-2">
                <div className="flex justify-between">
                  <span>
                    {fmtDate(p.paidAt)} · {METHODS[p.method].icon} {METHODS[p.method].label}
                  </span>
                  <span className="font-semibold text-green-700">{brl(p.amount)}</span>
                </div>
                <div className="text-xs text-stone-400">
                  {p.orders.map((o) => `${o.quantity}x ${o.productName}`).join(", ")}
                </div>
              </li>
            ))}
          </ul>
        </details>
      )}

      <details className="card">
        <summary className="cursor-pointer font-bold">Editar cliente</summary>
        <ActionForm action={updateCustomer} className="mt-3 space-y-3">
          <input type="hidden" name="id" value={customer.id} />
          <div>
            <label className="label">Nome</label>
            <input name="name" className="input" defaultValue={customer.name} required />
          </div>
          <div>
            <label className="label">
              WhatsApp com DDD <span className="font-normal text-stone-400">(opcional)</span>
            </label>
            <input
              name="phone"
              className="input"
              defaultValue={customer.phone ? prettyPhone(customer.phone) : ""}
              placeholder="34 99999-9999"
              inputMode="tel"
              pattern="[\d\s\(\)+\-]{10,}"
            />
          </div>
          <CustomerTypePicker defaultValue={customer.type} />
          <Submit className="btn w-full">Salvar</Submit>
        </ActionForm>
        <ActionForm action={deleteCustomer} className="mt-2">
          <input type="hidden" name="id" value={customer.id} />
          <Submit className="w-full py-2 text-sm text-red-600" confirm="Excluir cliente e todo o histórico?">
            Excluir cliente
          </Submit>
        </ActionForm>
      </details>
    </div>
  );
}
