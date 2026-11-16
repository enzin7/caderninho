"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { isCustomerType, METHODS, normalizePhone, parsePrice, type Method } from "@/lib/format";
import { brtNow } from "@/lib/month";
import { COOKIE, sessionToken } from "@/lib/auth";

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

function refresh(customerId?: string) {
  if (customerId) revalidatePath(`/clientes/${customerId}`);
  revalidatePath("/");
  revalidatePath("/cobranca");
  revalidatePath("/financeiro");
  revalidatePath("/relatorios");
}

export async function login(_: string | null, fd: FormData) {
  if (s(fd, "password") !== process.env.APP_PASSWORD) return "Senha incorreta";
  (await cookies()).set(COOKIE, await sessionToken(), {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 365,
    path: "/",
  });
  redirect("/");
}

// ---------- clientes ----------
export async function createCustomer(fd: FormData) {
  const name = s(fd, "name");
  const phone = normalizePhone(s(fd, "phone"));
  const type = s(fd, "type");
  if (!name || phone.length < 12 || !isCustomerType(type)) return;
  const c = await db.customer.create({ data: { name, phone, type } });
  revalidatePath("/");
  redirect(`/clientes/${c.id}`);
}

export async function updateCustomer(fd: FormData) {
  const id = s(fd, "id");
  const type = s(fd, "type");
  await db.customer.update({
    where: { id },
    data: { name: s(fd, "name"), phone: normalizePhone(s(fd, "phone")), ...(isCustomerType(type) && { type }) },
  });
  refresh(id);
}

export async function deleteCustomer(fd: FormData) {
  await db.customer.delete({ where: { id: s(fd, "id") } });
  refresh();
  redirect("/");
}

// ---------- pedidos (carrinho) ----------
export async function addSale(customerId: string, items: { productId: string; quantity: number }[], date?: string) {
  const valid = items.filter((i) => i.quantity > 0);
  if (!valid.length) return;
  const products = await db.product.findMany({ where: { id: { in: valid.map((i) => i.productId) } } });
  const byId = new Map(products.map((p) => [p.id, p] as const));

  const today = brtNow().toISOString().slice(0, 10);
  const createdAt =
    date && date !== today && /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T12:00:00-03:00`) : new Date();
  const saleId = crypto.randomUUID();

  await db.order.createMany({
    data: valid
      .filter((i) => byId.has(i.productId))
      .map((i) => {
        const p = byId.get(i.productId)!;
        return {
          saleId,
          customerId,
          productId: p.id,
          productName: p.name,
          unitPrice: p.price,
          quantity: Math.floor(i.quantity),
          createdAt,
        };
      }),
  });
  refresh(customerId);
}

export async function deleteOrder(fd: FormData) {
  const o = await db.order.delete({ where: { id: s(fd, "id") } });
  refresh(o.customerId);
}

// ---------- pagamentos ----------
export async function markPaid(fd: FormData) {
  const customerId = s(fd, "customerId");
  const method = s(fd, "method") as Method;
  if (!(method in METHODS)) return;

  await db.$transaction(async (tx) => {
    const open = await tx.order.findMany({ where: { customerId, paidAt: null } });
    if (!open.length) return;
    const amount = open.reduce((sum, o) => sum + o.quantity * o.unitPrice, 0);
    const paidAt = new Date();
    const payment = await tx.payment.create({ data: { customerId, amount, method, paidAt } });
    await tx.order.updateMany({
      where: { id: { in: open.map((o) => o.id) } },
      data: { paidAt, paymentId: payment.id },
    });
  });
  refresh(customerId);
}

export async function undoPayment(fd: FormData) {
  const id = s(fd, "id");
  const p = await db.$transaction(async (tx) => {
    await tx.order.updateMany({ where: { paymentId: id }, data: { paidAt: null, paymentId: null } });
    return tx.payment.delete({ where: { id } });
  });
  refresh(p.customerId);
}

// ---------- produtos ----------
export async function saveProduct(fd: FormData) {
  const id = s(fd, "id");
  const data = { name: s(fd, "name"), price: parsePrice(s(fd, "price")) };
  if (!data.name || data.price <= 0) return;
  if (id) await db.product.update({ where: { id }, data });
  else await db.product.create({ data });
  revalidatePath("/produtos");
}

export async function toggleProduct(fd: FormData) {
  const p = await db.product.findUniqueOrThrow({ where: { id: s(fd, "id") } });
  await db.product.update({ where: { id: p.id }, data: { active: !p.active } });
  revalidatePath("/produtos");
}

// ---------- config ----------
export async function saveSettings(fd: FormData) {
  const data = {
    pixKey: s(fd, "pixKey"),
    pixName: s(fd, "pixName"),
    pixCity: s(fd, "pixCity"),
    template: String(fd.get("template") ?? ""),
  };
  await db.settings.upsert({ where: { id: 1 }, update: data, create: { id: 1, ...data } });
  revalidatePath("/config");
  revalidatePath("/cobranca");
}
