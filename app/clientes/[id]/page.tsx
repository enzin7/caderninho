import { notFound } from "next/navigation";
import { db, getSettings } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getBills } from "@/lib/billing";
import { brl, fmtDate, fmtMonthYear, METHODS, prettyPhone, toId, waLink } from "@/lib/format";
import { deleteCustomer, deleteOrder, updateCustomer } from "@/app/actions";
import PayButton from "@/components/PayButton";
import SendBill from "@/components/SendBill";
import Submit from "@/components/Submit";
import AddOrder from "@/components/AddOrder";
import CustomerShippingFields from "@/components/CustomerShippingFields";
import CustomerTypeBadge from "@/components/CustomerTypeBadge";
import CustomerTypePicker from "@/components/CustomerTypePicker";
import ActionForm from "@/components/ActionForm";
import { BackBar } from "@/components/Header";
import { IconChat, IconChevron, IconSend, IconX } from "@/components/Icons";

export const dynamic = "force-dynamic";

export default async function Cliente({ params }: { params: Promise<{ id: string }> }) {
  const id = toId((await params).id);
  if (!id) notFound();
  const userId = await requireUser();
  const [customer, products, bills, customTypes, settings] = await Promise.all([
    db.customer.findFirst({
      where: { id, userId },
      include: {
        orders: { where: { paidAt: null }, orderBy: { createdAt: "desc" } },
        payments: { orderBy: { paidAt: "desc" }, take: 50, include: { orders: true } },
      },
    }),
    db.product.findMany({ where: { userId, active: true }, orderBy: { name: "asc" } }),
    getBills(userId, id),
    db.customCategory.findMany({
      where: { userId, kind: "CUSTOMER_TYPE" },
      select: { id: true, name: true, color: true },
      orderBy: { id: "asc" },
    }),
    getSettings(userId),
  ]);
  if (!customer) notFound();
  const shipping = settings.shippingEnabled;

  const open = customer.orders;
  const bill = bills[0];
  const sales = new Set(open.map((o) => o.saleId ?? o.id)).size;

  return (
    <div className="flex flex-col gap-3.5">
      <BackBar
        href="/"
        right={
          <a
            href={waLink(customer.phone)}
            target="_blank"
            className="flex h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 text-[13px] font-medium"
          >
            <IconChat size={16} />
            Conversar
          </a>
        }
      />

      <div>
        <h1 className="flex flex-wrap items-center gap-2 font-display text-[28px] leading-tight font-bold tracking-[-0.03em]">
          {customer.name} <CustomerTypeBadge type={customer.type} customs={customTypes} />
        </h1>
        <div className="num mt-0.5 text-[13px] text-muted">
          {prettyPhone(customer.phone)} · cliente desde {fmtMonthYear(customer.createdAt)}
        </div>
        {customer.address && <div className="mt-0.5 text-[13px] text-muted">{customer.address}</div>}
      </div>

      <div className="card-dark flex flex-col gap-3">
        <div className="flex items-baseline justify-between text-xs text-on-dark">
          <span>{bill ? `Em aberto · ${sales} ${sales === 1 ? "pedido" : "pedidos"}` : "Em dia"}</span>
          {bill && <span>desde {fmtDate(bill.since)}</span>}
        </div>
        <div className="num font-display text-[34px] font-bold tracking-[-0.03em]">{brl(bill?.total ?? 0)}</div>
        {bill && bill.credit > 0 && (
          <div className="text-xs text-on-dark">{brl(bill.credit)} já recebido parcialmente</div>
        )}
        {bill && (
          <div className="grid grid-cols-2 gap-2">
            <SendBill
              waUrl={bill.waUrl}
              pix={bill.pix}
              className="flex h-11 items-center justify-center gap-1.5 rounded-xl bg-surface text-sm font-semibold text-ink"
            >
              <IconSend size={16} strokeWidth={2} />
              Cobrar
            </SendBill>
            <PayButton
              customerId={customer.id}
              name={customer.name}
              total={bill.total}
              className="h-11 rounded-xl border border-ink-2 text-sm font-semibold text-white"
            />
          </div>
        )}
        {bill && !customer.phone && (
          <p className="text-xs text-on-dark">
            Sem WhatsApp cadastrado: o Cobrar abre o WhatsApp para você escolher o contato.
          </p>
        )}
      </div>

      <AddOrder
        customerId={customer.id}
        products={products.map((p) => ({ id: p.id, name: p.name, price: p.price }))}
        shipping={shipping}
      />

      {open.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="section-title">Em aberto</h2>
          <ul className="card rows overflow-hidden">
            {open.map((o) => (
              <li key={o.id} className="flex items-center gap-3 py-1 pr-1 pl-3.5">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[15px] font-medium">
                    {o.quantity}x {o.productName}
                  </div>
                  <div className="num text-xs text-muted">
                    {fmtDate(o.createdAt)} · {brl(o.unitPrice * o.quantity)}
                  </div>
                </div>
                <ActionForm action={deleteOrder}>
                  <input type="hidden" name="id" value={o.id} />
                  <Submit
                    className="flex h-11 w-11 items-center justify-center rounded-xl text-muted active:bg-danger-soft active:text-danger"
                    confirm={`Remover ${o.quantity}x ${o.productName}?`}
                  >
                    <IconX size={16} />
                    <span className="sr-only">Remover item</span>
                  </Submit>
                </ActionForm>
              </li>
            ))}
          </ul>
        </section>
      )}

      {customer.payments.length > 0 && (
        <details className="card group">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-3.5 text-[15px] font-medium">
            Pagamentos ({customer.payments.length})
            <IconChevron size={16} className="text-faint transition group-open:rotate-90" />
          </summary>
          <ul className="rows border-t border-line-2">
            {customer.payments.map((p) => (
              <li key={p.id} className="px-3.5 py-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="num">
                    {fmtDate(p.paidAt)} · {METHODS[p.method].label}
                    {p.orders.length === 0 && <span className="ml-1 text-muted"> · Parcial</span>}
                  </span>
                  <span className="num font-semibold text-accent">{brl(p.amount)}</span>
                </div>
                <div className="text-xs text-muted">
                  {p.orders.length > 0
                    ? p.orders.map((o) => `${o.quantity}x ${o.productName}`).join(", ")
                    : "Recebimento parcial"}
                </div>
              </li>
            ))}
          </ul>
        </details>
      )}

      <details className="card group">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-3.5 text-[15px] font-medium">
          Editar cliente
          <IconChevron size={16} className="text-faint transition group-open:rotate-90" />
        </summary>
        <div className="border-t border-line-2 p-3.5">
          <ActionForm action={updateCustomer} className="flex flex-col gap-3">
            <input type="hidden" name="id" value={customer.id} />
            <div>
              <label className="label" htmlFor="c-name">
                Nome
              </label>
              <input id="c-name" name="name" className="input" defaultValue={customer.name} required />
            </div>
            <div>
              <label className="label" htmlFor="c-phone">
                WhatsApp com DDD <span className="font-normal text-muted">(opcional)</span>
              </label>
              <input
                id="c-phone"
                name="phone"
                className="input"
                defaultValue={customer.phone ? prettyPhone(customer.phone) : ""}
                placeholder="34 99999-9999"
                inputMode="tel"
                autoComplete="tel-national"
              />
            </div>
            {shipping ? (
              <CustomerShippingFields customer={customer} />
            ) : (
              <div>
                <label className="label" htmlFor="c-address-edit">
                  Endereço <span className="font-normal text-muted">(opcional)</span>
                </label>
                <input
                  id="c-address-edit"
                  name="address"
                  className="input"
                  defaultValue={customer.address}
                  placeholder="Ex.: Rua das Flores, 123 – Centro"
                  autoComplete="street-address"
                />
              </div>
            )}
            <CustomerTypePicker defaultValue={customer.type} initialCustoms={customTypes} />
            <Submit className="btn-dark w-full">Salvar</Submit>
          </ActionForm>
          <ActionForm action={deleteCustomer} className="mt-2">
            <input type="hidden" name="id" value={customer.id} />
            <Submit
              className="w-full py-3 text-sm font-medium text-danger"
              confirm="Excluir cliente e todo o histórico?"
            >
              Excluir cliente
            </Submit>
          </ActionForm>
        </div>
      </details>
      {/* espaço extra: a barra do carrinho fica fixa no rodapé */}
      <div className="h-14" aria-hidden="true" />
    </div>
  );
}
