"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import {
  isCustomerType,
  isExpenseCategory,
  METHODS,
  parseOptionalPhone,
  parsePrice,
  toId,
  type Method,
} from "@/lib/format";
import { brtNow } from "@/lib/month";
import { COOKIE, sessionToken } from "@/lib/auth";

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const n = (fd: FormData, k: string) => toId(fd.get(k));

function refresh(customerId?: number) {
  if (customerId) revalidatePath(`/clientes/${customerId}`);
  revalidatePath("/");
  revalidatePath("/cobranca");
  revalidatePath("/financeiro");
  revalidatePath("/relatorios");
}

/** "YYYY-MM-DD" de um dia anterior -> meio-dia desse dia em Brasília; hoje/vazio/inválido -> agora */
function dateOrNow(date?: string) {
  const today = brtNow().toISOString().slice(0, 10);
  return date && date !== today && /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T12:00:00-03:00`) : new Date();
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
  const phone = parseOptionalPhone(s(fd, "phone")); // "" = sem WhatsApp
  const type = s(fd, "type");
  if (!name || phone === null || !isCustomerType(type)) return;
  const c = await db.customer.create({ data: { name, phone, type } });
  revalidatePath("/");
  redirect(`/clientes/${c.id}`);
}

export async function updateCustomer(fd: FormData) {
  const id = n(fd, "id");
  if (!id) return;
  const name = s(fd, "name");
  const phone = parseOptionalPhone(s(fd, "phone")); // inválido (null) = mantém o atual
  const type = s(fd, "type");
  await db.customer.update({
    where: { id },
    data: {
      ...(name && { name }),
      ...(phone !== null && { phone }),
      ...(isCustomerType(type) && { type }),
    },
  });
  refresh(id);
}

export async function deleteCustomer(fd: FormData) {
  const id = n(fd, "id");
  if (!id) return;
  await db.customer.delete({ where: { id } });
  refresh();
  redirect("/");
}

// ---------- pedidos (carrinho) ----------
/**
 * Lança uma venda. Sem `paidWith` vira fiado (em aberto); com `paidWith` (ex.: "DINHEIRO")
 * já nasce paga: cria o pagamento só destes itens, na data da venda.
 */
export async function addSale(
  customerId: number,
  items: { productId: number; quantity: number }[],
  date?: string,
  paidWith?: string,
) {
  const cid = toId(customerId);
  if (!cid || !Array.isArray(items)) return;
  const valid = items
    .map((i) => ({ productId: toId(i?.productId), quantity: Math.floor(Number(i?.quantity)) }))
    .filter((i): i is { productId: number; quantity: number } => !!i.productId && i.quantity > 0);
  if (!valid.length) return;
  const products = await db.product.findMany({ where: { id: { in: valid.map((i) => i.productId) } } });
  const byId = new Map(products.map((p) => [p.id, p] as const));
  const lines = valid.filter((i) => byId.has(i.productId));
  if (!lines.length) return;

  const createdAt = dateOrNow(date);
  const method = paidWith && Object.hasOwn(METHODS, paidWith) ? (paidWith as Method) : null;

  // saleId = id do primeiro pedido da venda
  await db.$transaction(async (tx) => {
    const created = await tx.order.createManyAndReturn({
      select: { id: true },
      data: lines.map((i) => {
        const p = byId.get(i.productId)!;
        return {
          customerId: cid,
          productId: p.id,
          productName: p.name,
          unitPrice: p.price,
          quantity: i.quantity,
          createdAt,
        };
      }),
    });
    const ids = created.map((o) => o.id);
    let payment: { id: number } | null = null;
    if (method) {
      const amount = lines.reduce((sum, i) => sum + byId.get(i.productId)!.price * i.quantity, 0);
      payment = await tx.payment.create({
        data: { customerId: cid, amount, method, paidAt: createdAt },
        select: { id: true },
      });
    }
    await tx.order.updateMany({
      where: { id: { in: ids } },
      data: { saleId: Math.min(...ids), ...(payment && { paidAt: createdAt, paymentId: payment.id }) },
    });
  });
  refresh(cid);
}

export async function deleteOrder(fd: FormData) {
  const id = n(fd, "id");
  if (!id) return;
  const o = await db.order.delete({ where: { id } });
  refresh(o.customerId);
}

// ---------- pagamentos ----------
export async function markPaid(fd: FormData) {
  const customerId = n(fd, "customerId");
  const method = s(fd, "method") as Method;
  if (!customerId || !Object.hasOwn(METHODS, method)) return;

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
  const id = n(fd, "id");
  if (!id) return;
  const p = await db.$transaction(async (tx) => {
    await tx.order.updateMany({ where: { paymentId: id }, data: { paidAt: null, paymentId: null } });
    return tx.payment.delete({ where: { id } });
  });
  refresh(p.customerId);
}

// ---------- produtos ----------
export async function saveProduct(fd: FormData) {
  const id = n(fd, "id");
  const data = { name: s(fd, "name"), price: parsePrice(s(fd, "price")) };
  if (!data.name || data.price <= 0) return;
  if (id) await db.product.update({ where: { id }, data });
  else await db.product.create({ data });
  revalidatePath("/produtos");
}

export async function toggleProduct(fd: FormData) {
  const id = n(fd, "id");
  if (!id) return;
  const p = await db.product.findUniqueOrThrow({ where: { id } });
  await db.product.update({ where: { id: p.id }, data: { active: !p.active } });
  revalidatePath("/produtos");
}

// ---------- despesas ----------
export async function addExpense(fd: FormData) {
  const description = s(fd, "description");
  const amount = parsePrice(s(fd, "amount"));
  const category = s(fd, "category");
  if (!description || amount <= 0 || !isExpenseCategory(category)) return;
  await db.expense.create({ data: { description, amount, category, date: dateOrNow(s(fd, "date")) } });
  revalidatePath("/despesas");
  revalidatePath("/financeiro");
}

export async function deleteExpense(fd: FormData) {
  const id = n(fd, "id");
  if (!id) return;
  await db.expense.delete({ where: { id } });
  revalidatePath("/despesas");
  revalidatePath("/financeiro");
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
