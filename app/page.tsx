import Link from "next/link";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { brl } from "@/lib/format";
import CustomerSearch from "@/components/CustomerSearch";
import ReviewBanner from "@/components/ReviewBanner";
import { TopBar } from "@/components/Header";
import { IconPlus, IconSliders } from "@/components/Icons";

export const dynamic = "force-dynamic";

export default async function Clientes() {
  const userId = await requireUser();
  const jar = await cookies();
  const [customers, hasReview] = await Promise.all([
    db.customer.findMany({
      where: { userId },
      orderBy: { name: "asc" },
      include: {
        orders: { where: { paidAt: null }, select: { id: true, saleId: true, quantity: true, unitPrice: true } },
      },
    }),
    db.review.findUnique({ where: { userId }, select: { id: true } }),
  ]);
  const showReviewBanner = !hasReview && !jar.get("cd_review_snooze");
  const list = customers.map((c) => ({
    id: c.id,
    name: c.name,
    phone: c.phone,
    open: c.orders.reduce((s, o) => s + o.quantity * o.unitPrice, 0),
    sales: new Set(c.orders.map((o) => o.saleId ?? o.id)).size,
  }));
  const toReceive = list.reduce((s, c) => s + c.open, 0);
  const debtors = list.filter((c) => c.open > 0).length;

  return (
    <div className="flex flex-col gap-4">
      <TopBar
        right={
          <Link href="/config" aria-label="Configurações" className="icon-btn">
            <IconSliders />
          </Link>
        }
      />
      <div className="flex items-end justify-between">
        <h1 className="h1">Clientes</h1>
        <span className="num text-[13px] text-muted">
          {list.length} {list.length === 1 ? "cadastrado" : "cadastrados"}
        </span>
      </div>

      {showReviewBanner && <ReviewBanner />}

      <CustomerSearch customers={list}>
        <div className="grid grid-cols-2 gap-2">
          <Link href="/cobranca" className="rounded-2xl bg-card-dark p-3.5 text-white">
            <div className="text-xs text-on-dark">A receber</div>
            <div className="num mt-1 font-display text-[22px] font-bold tracking-[-0.02em]">{brl(toReceive)}</div>
          </Link>
          <div className="card p-3.5">
            <div className="text-xs text-muted">Devendo</div>
            <div className="num mt-1 font-display text-[22px] font-bold tracking-[-0.02em]">
              {debtors}{" "}
              <span className="text-[13px] font-medium text-muted">{debtors === 1 ? "cliente" : "clientes"}</span>
            </div>
          </div>
        </div>
      </CustomerSearch>

      <Link href="/clientes/novo" className="fab bg-accent text-on-accent">
        <IconPlus />
        Novo cliente
      </Link>
    </div>
  );
}
