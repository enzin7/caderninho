"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import {
  brl,
  isCustomerType,
  isExpenseCategory,
  METHODS,
  checkPhone,
  parsePrice,
  toId,
  type Method,
} from "@/lib/format";
import { brtNow } from "@/lib/month";
import { COOKIE, sessionToken } from "@/lib/auth";
import { fail, success, type ActionResult } from "@/lib/action";
import { normalizePixKey } from "@/lib/pix";

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const n = (fd: FormData, k: string) => toId(fd.get(k));

function refresh(customerId?: number) {
  if (customerId) revalidatePath(`/clientes/${customerId}`);
  revalidatePath("/");
  revalidatePath("/cobranca");
  revalidatePath("/financeiro");
  revalidatePath("/relatorios");
}

/** Erro do banco/servidor -> mensagem para a pessoa (o detalhe técnico vai para o log). */
function friendly(e: unknown): string {
  const code = (e as { code?: string })?.code;
  if (code === "P2025") return "Registro não encontrado: talvez já tenha sido excluído. Atualize a tela.";
  if (code === "P2003") return "Não dá para excluir: este registro está em uso.";
  if (code === "P1001" || code === "P1002" || code === "P1017")
    return "Banco de dados indisponível agora. Tente de novo em instantes.";
  return "Erro inesperado ao salvar. Tente de novo.";
}

/** Se o banco travar (sem responder), o Prisma espera para sempre: desiste após este tempo. */
const ACTION_TIMEOUT_MS = 15_000;
const TIMEOUT = Symbol("timeout");

/**
 * Roda a ação; qualquer exceção vira { ok: false } com mensagem amigável, e um banco
 * que não responde vira erro em vez de deixar o botão carregando para sempre.
 */
async function attempt(fn: () => Promise<ActionResult>): Promise<ActionResult> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const r = await Promise.race([
      fn(),
      new Promise<typeof TIMEOUT>((res) => (timer = setTimeout(() => res(TIMEOUT), ACTION_TIMEOUT_MS))),
    ]);
    if (r === TIMEOUT) {
      console.error("[action] timeout");
      return fail(
        "O servidor demorou demais para responder. Atualize a tela e confira se salvou antes de tentar de novo.",
      );
    }
    return r;
  } catch (e) {
    console.error("[action]", e);
    return fail(friendly(e));
  } finally {
    clearTimeout(timer);
  }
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
/** Valida nome, WhatsApp e vínculo do formulário de cliente; erro já aponta o campo. */
function readCustomer(fd: FormData) {
  const name = s(fd, "name").replace(/\s+/g, " ");
  const type = s(fd, "type");
  if (!name) return fail("Informe o nome do cliente.", "name");
  if (name.length < 2) return fail("Nome curto demais: digite pelo menos 2 letras.", "name");
  const phone = checkPhone(s(fd, "phone"));
  if ("error" in phone) return fail(phone.error, "phone");
  if (!isCustomerType(type))
    return fail("Escolha o vínculo do cliente (Estagiário, Jovem Aprendiz, CLT, Supervisor ou Externo).", "type");
  return { name, phone: phone.phone, type };
}

/** Já existe outro cliente com esse nome (sem diferenciar maiúsculas/acentos de digitação)? */
const sameName = (name: string, exceptId?: number) =>
  db.customer.findFirst({
    where: { name: { equals: name, mode: "insensitive" }, ...(exceptId && { id: { not: exceptId } }) },
    select: { id: true },
  });

export async function createCustomer(fd: FormData): Promise<ActionResult> {
  const c = readCustomer(fd);
  if ("ok" in c) return c;
  return attempt(async () => {
    const dup = await sameName(c.name);
    const created = await db.customer.create({ data: c });
    revalidatePath("/");
    const msg = `Cliente ${c.name} cadastrado com sucesso!`;
    return dup
      ? {
          ok: true,
          kind: "warning",
          msg: `${msg} Atenção: já existia outro cliente com o nome ${c.name}. Se for a mesma pessoa, exclua um dos dois.`,
          redirectTo: `/clientes/${created.id}`,
        }
      : success(c.phone ? msg : `${msg} Sem WhatsApp: dá para adicionar depois em Editar cliente.`, {
          redirectTo: `/clientes/${created.id}`,
        });
  });
}

export async function updateCustomer(fd: FormData): Promise<ActionResult> {
  const id = n(fd, "id");
  if (!id) return fail("Cliente inválido. Atualize a tela.");
  const c = readCustomer(fd);
  if ("ok" in c) return c; // nada é salvo se algum campo estiver errado
  return attempt(async () => {
    const dup = await sameName(c.name, id);
    await db.customer.update({ where: { id }, data: c });
    refresh(id);
    return dup
      ? { ok: true, kind: "warning", msg: `Dados de ${c.name} salvos. Atenção: existe outro cliente com o mesmo nome.` }
      : success(`Dados de ${c.name} salvos com sucesso!`);
  });
}

export async function deleteCustomer(fd: FormData): Promise<ActionResult> {
  const id = n(fd, "id");
  if (!id) return fail("Cliente inválido. Atualize a tela.");
  return attempt(async () => {
    const c = await db.customer.delete({ where: { id } });
    refresh();
    return success(`${c.name} excluído(a), com todo o histórico.`, { redirectTo: "/" });
  });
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
): Promise<ActionResult> {
  const cid = toId(customerId);
  if (!cid || !Array.isArray(items)) return fail("Cliente inválido. Atualize a tela.");
  const valid = items
    .map((i) => ({ productId: toId(i?.productId), quantity: Math.floor(Number(i?.quantity)) }))
    .filter((i): i is { productId: number; quantity: number } => !!i.productId && i.quantity > 0);
  if (!valid.length) return fail("Adicione ao menos um produto.");
  const method = paidWith && Object.hasOwn(METHODS, paidWith) ? (paidWith as Method) : null;
  if (paidWith && !method) return fail("Forma de pagamento inválida.");

  return attempt(async () => {
    const products = await db.product.findMany({ where: { id: { in: valid.map((i) => i.productId) } } });
    const byId = new Map(products.map((p) => [p.id, p] as const));
    const lines = valid.filter((i) => byId.has(i.productId));
    if (lines.length < valid.length) return fail("Algum produto não existe mais. Atualize a tela.");

    const createdAt = dateOrNow(date);
    const total = lines.reduce((sum, i) => sum + byId.get(i.productId)!.price * i.quantity, 0);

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
      const payment = method
        ? await tx.payment.create({
            data: { customerId: cid, amount: total, method, paidAt: createdAt },
            select: { id: true },
          })
        : null;
      await tx.order.updateMany({
        where: { id: { in: ids } },
        data: { saleId: Math.min(...ids), ...(payment && { paidAt: createdAt, paymentId: payment.id }) },
      });
    });
    refresh(cid);
    return success(
      method
        ? `Venda de ${brl(total)} lançada, paga em ${METHODS[method].label}.`
        : `Pedido de ${brl(total)} lançado no fiado.`,
    );
  });
}

export async function deleteOrder(fd: FormData): Promise<ActionResult> {
  const id = n(fd, "id");
  if (!id) return fail("Item inválido. Atualize a tela.");
  return attempt(async () => {
    const o = await db.order.delete({ where: { id } });
    refresh(o.customerId);
    return success(`Item removido: ${o.quantity}x ${o.productName}.`);
  });
}

// ---------- pagamentos ----------
export async function markPaid(fd: FormData): Promise<ActionResult> {
  const customerId = n(fd, "customerId");
  const method = s(fd, "method");
  if (!customerId) return fail("Cliente inválido. Atualize a tela.");
  if (!Object.hasOwn(METHODS, method)) return fail("Escolha a forma de pagamento.");
  const m = method as Method;

  return attempt(async () => {
    const amount = await db.$transaction(async (tx) => {
      const open = await tx.order.findMany({ where: { customerId, paidAt: null } });
      if (!open.length) return 0;
      const amount = open.reduce((sum, o) => sum + o.quantity * o.unitPrice, 0);
      const paidAt = new Date();
      const payment = await tx.payment.create({ data: { customerId, amount, method: m, paidAt } });
      await tx.order.updateMany({
        where: { id: { in: open.map((o) => o.id) } },
        data: { paidAt, paymentId: payment.id },
      });
      return amount;
    });
    refresh(customerId);
    if (!amount) return { ok: true, kind: "info", msg: "Nada em aberto para este cliente." };
    return success(`Pagamento de ${brl(amount)} registrado (${METHODS[m].label}).`);
  });
}

export async function undoPayment(fd: FormData): Promise<ActionResult> {
  const id = n(fd, "id");
  if (!id) return fail("Pagamento inválido. Atualize a tela.");
  return attempt(async () => {
    const p = await db.$transaction(async (tx) => {
      await tx.order.updateMany({ where: { paymentId: id }, data: { paidAt: null, paymentId: null } });
      return tx.payment.delete({ where: { id } });
    });
    refresh(p.customerId);
    return success(`Pagamento de ${brl(p.amount)} estornado: os pedidos voltaram para em aberto.`);
  });
}

// ---------- produtos ----------
export async function saveProduct(fd: FormData): Promise<ActionResult> {
  const id = n(fd, "id");
  const data = { name: s(fd, "name"), price: parsePrice(s(fd, "price")) };
  if (!data.name) return fail("Informe o nome do produto.", "name");
  if (data.price <= 0) return fail("Preço inválido: digite o valor em reais, ex.: 8,00.", "price");
  return attempt(async () => {
    if (id) await db.product.update({ where: { id }, data });
    else await db.product.create({ data });
    revalidatePath("/produtos");
    return success(id ? `${data.name} salvo: ${brl(data.price)}.` : `${data.name} cadastrado: ${brl(data.price)}.`);
  });
}

export async function toggleProduct(fd: FormData): Promise<ActionResult> {
  const id = n(fd, "id");
  if (!id) return fail("Produto inválido. Atualize a tela.");
  return attempt(async () => {
    const p = await db.product.findUniqueOrThrow({ where: { id } });
    await db.product.update({ where: { id: p.id }, data: { active: !p.active } });
    revalidatePath("/produtos");
    return success(p.active ? `${p.name} desativado: não aparece mais nos pedidos.` : `${p.name} reativado.`);
  });
}

// ---------- despesas ----------
export async function addExpense(fd: FormData): Promise<ActionResult> {
  const description = s(fd, "description");
  const amount = parsePrice(s(fd, "amount"));
  const category = s(fd, "category");
  if (!description) return fail("Diga o que foi comprado, ex.: Chocolate 1kg.", "description");
  if (amount <= 0) return fail("Valor inválido: digite quanto custou em reais, ex.: 42,90.", "amount");
  if (!isExpenseCategory(category))
    return fail("Escolha a categoria (Ingredientes, Embalagens ou Outros).", "category");
  return attempt(async () => {
    await db.expense.create({ data: { description, amount, category, date: dateOrNow(s(fd, "date")) } });
    revalidatePath("/despesas");
    revalidatePath("/financeiro");
    return success(`Despesa de ${brl(amount)} lançada.`);
  });
}

export async function deleteExpense(fd: FormData): Promise<ActionResult> {
  const id = n(fd, "id");
  if (!id) return fail("Despesa inválida. Atualize a tela.");
  return attempt(async () => {
    const e = await db.expense.delete({ where: { id } });
    revalidatePath("/despesas");
    revalidatePath("/financeiro");
    return success(`Despesa excluída: ${e.description}.`);
  });
}

// ---------- config ----------
export async function saveSettings(fd: FormData): Promise<ActionResult> {
  const data = {
    pixKey: s(fd, "pixKey"),
    pixName: s(fd, "pixName"),
    pixCity: s(fd, "pixCity"),
    template: String(fd.get("template") ?? ""),
  };
  return attempt(async () => {
    await db.settings.upsert({ where: { id: 1 }, update: data, create: { id: 1, ...data } });
    revalidatePath("/config");
    revalidatePath("/cobranca");
    if (!data.pixKey)
      return { ok: true, kind: "warning", msg: "Salvo, mas sem chave PIX as cobranças vão sem o código." };
    // celular com 10 dígitos (DDD + 8): quase sempre falta o 9
    if (/^\+55\d{10}$/.test(normalizePixKey(data.pixKey)))
      return {
        ok: true,
        kind: "warning",
        msg: "Salvo, mas a chave de celular tem só 10 dígitos. Celular tem 11 (DDD + 9 + número): confira se falta o 9.",
      };
    return success("Configurações salvas.");
  });
}
