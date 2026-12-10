"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import {
  brl,
  checkPhone,
  customCategoryId,
  isEmail,
  isExpenseCategory,
  METHODS,
  parsePrice,
  toId,
  type Method,
} from "@/lib/format";
import { brtNow } from "@/lib/month";
import { getUserId } from "@/lib/auth";
import { COOKIE, SESSION_MAX_AGE, signSession } from "@/lib/session";
import { checkPassword, hashPassword } from "@/lib/password";
import { fail, success, type ActionResult } from "@/lib/action";
import { normalizePixKey, pixPayload } from "@/lib/pix";
import { getSettings } from "@/lib/db";
import {
  confirmationMessage,
  dayToDate,
  DEFAULT_METHODS,
  isDeliveryKind,
  onlyDigits,
  postDay as calcPostDay,
  REMINDER_OPTIONS,
  STATUS,
  type StatusKey,
} from "@/lib/shipping";
import { THEME_COOKIE, isTheme } from "@/lib/theme";

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const n = (fd: FormData, k: string) => toId(fd.get(k));

function refresh(customerId?: number) {
  if (customerId) revalidatePath(`/clientes/${customerId}`);
  revalidatePath("/");
  revalidatePath("/cobranca");
  revalidatePath("/financeiro");
  revalidatePath("/produtos");
  revalidatePath("/envios");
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

/** `attempt` só para quem está logado: `fn` recebe o id da conta (todas as consultas filtram por ele). */
async function asUser(fn: (uid: number) => Promise<ActionResult>): Promise<ActionResult> {
  const uid = await getUserId();
  if (!uid) return { ok: false, msg: "Sua sessão terminou. Entre de novo.", redirectTo: "/login" };
  return attempt(() => fn(uid));
}

/** "YYYY-MM-DD" de um dia anterior -> meio-dia desse dia em Brasília; hoje/vazio/inválido -> agora */
function dateOrNow(date?: string) {
  const today = brtNow().toISOString().slice(0, 10);
  return date && date !== today && /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T12:00:00-03:00`) : new Date();
}

// ---------- conta ----------
async function setThemeCookie(theme: string) {
  (await cookies()).set(THEME_COOKIE, theme, { maxAge: SESSION_MAX_AGE, path: "/", sameSite: "lax" });
}

async function startSession(userId: number) {
  (await cookies()).set(COOKIE, await signSession(userId), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: SESSION_MAX_AGE,
    path: "/",
  });
}

export async function login(fd: FormData): Promise<ActionResult> {
  const email = s(fd, "email").toLowerCase();
  const password = String(fd.get("password") ?? "");
  if (!email) return fail("Digite seu e-mail.", "email");
  if (!password) return fail("Digite sua senha.", "password");
  return attempt(async () => {
    const user = await db.user.findUnique({
      where: { email },
      select: { id: true, passwordHash: true, blocked: true, theme: true },
    });
    // confere a senha mesmo sem conta, para não revelar quais e-mails existem
    const ok = await checkPassword(password, user?.passwordHash);
    if (!user || !ok) return fail("E-mail ou senha incorretos.", "password");
    if (user.blocked) return fail("Conta suspensa. Entre em contato para regularizar o pagamento.", "email");
    await startSession(user.id);
    await setThemeCookie(isTheme(user.theme) ? user.theme : "system");
    return success("Bem-vindo(a) de volta!", { redirectTo: "/" });
  });
}

export async function signup(fd: FormData): Promise<ActionResult> {
  const name = s(fd, "name").replace(/\s+/g, " ");
  const email = s(fd, "email").toLowerCase();
  const password = String(fd.get("password") ?? "");
  if (name.length < 2) return fail("Diga o nome do seu negócio (ex.: Brownies da Ana).", "name");
  if (!isEmail(email)) return fail("E-mail inválido. Confira, ex.: voce@email.com.", "email");
  if (password.length < 8) return fail("A senha precisa ter pelo menos 8 caracteres.", "password");
  return attempt(async () => {
    if (await db.user.findUnique({ where: { email }, select: { id: true } }))
      return fail("Já existe uma conta com esse e-mail. Entre pela tela de login.", "email");
    const user = await db.user.create({
      data: { name, email, passwordHash: await hashPassword(password), settings: { create: { pixName: name } } },
    });
    await startSession(user.id);
    return success(`Caderninho de ${name} criado! Comece cadastrando seus produtos.`, { redirectTo: "/produtos" });
  });
}

export async function logout(): Promise<ActionResult> {
  (await cookies()).delete(COOKIE);
  return success("Você saiu da conta.", { redirectTo: "/login" });
}

// ---------- clientes ----------
/** Valida nome, WhatsApp e endereço do formulário de cliente (tipo é validado em createCustomer/updateCustomer). */
function readCustomer(fd: FormData) {
  const name = s(fd, "name").replace(/\s+/g, " ");
  const address = s(fd, "address").replace(/\s+/g, " ");
  const type = s(fd, "type");
  if (!name) return fail("Informe o nome do cliente.", "name");
  if (name.length < 2) return fail("Nome curto demais: digite pelo menos 2 letras.", "name");
  const phone = checkPhone(s(fd, "phone"));
  if ("error" in phone) return fail(phone.error, "phone");
  if (!type) return fail("Escolha o vínculo do cliente.", "type");
  const ship = readShipFields(fd);
  if ("ok" in ship) return ship;
  // endereço livre só vem no formulário quando "Faço envios" está desligado: não apaga o que já existe
  return { name, phone: phone.phone, ...(fd.has("address") && { address }), type, ...ship };
}

/** Campos de envio do cliente: só vêm no formulário quando "Faço envios" está ligado. */
function readShipFields(fd: FormData) {
  if (!fd.has("cep")) return {};
  const document = onlyDigits(s(fd, "document"));
  const cep = onlyDigits(s(fd, "cep"));
  if (document && document.length !== 11 && document.length !== 14)
    return fail("CPF tem 11 números e CNPJ tem 14. Confira ou deixe em branco.", "document");
  if (cep && cep.length !== 8) return fail("CEP tem 8 números, ex.: 38400-000.", "cep");
  return {
    fullName: s(fd, "fullName").replace(/\s+/g, " "),
    document,
    cep,
    street: s(fd, "street"),
    number: s(fd, "number"),
    district: s(fd, "district"),
    city: s(fd, "city"),
    uf: s(fd, "uf").toUpperCase().slice(0, 2),
  };
}

/** Já existe outro cliente da conta com esse nome (sem diferenciar maiúsculas)? */
const sameName = (userId: number, name: string, exceptId?: number) =>
  db.customer.findFirst({
    where: { userId, name: { equals: name, mode: "insensitive" }, ...(exceptId && { id: { not: exceptId } }) },
    select: { id: true },
  });

export async function createCustomer(fd: FormData): Promise<ActionResult> {
  const c = readCustomer(fd);
  if ("ok" in c) return c;
  return asUser(async (userId) => {
    if (c.type) {
      const cid = customCategoryId(c.type);
      if (!cid || !(await db.customCategory.findFirst({ where: { id: cid, userId, kind: "CUSTOMER_TYPE" } })))
        return fail("Vínculo inválido. Escolha um da lista.", "type");
    }
    const dup = await sameName(userId, c.name);
    const created = await db.customer.create({ data: { ...c, userId } });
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
  return asUser(async (userId) => {
    if (c.type) {
      const cid = customCategoryId(c.type);
      if (!cid || !(await db.customCategory.findFirst({ where: { id: cid, userId, kind: "CUSTOMER_TYPE" } })))
        return fail("Vínculo inválido. Escolha um da lista.", "type");
    }
    const dup = await sameName(userId, c.name, id);
    const { count } = await db.customer.updateMany({ where: { id, userId }, data: c });
    if (!count) return fail("Cliente não encontrado. Atualize a tela.");
    refresh(id);
    return dup
      ? { ok: true, kind: "warning", msg: `Dados de ${c.name} salvos. Atenção: existe outro cliente com o mesmo nome.` }
      : success(`Dados de ${c.name} salvos com sucesso!`);
  });
}

export async function deleteCustomer(fd: FormData): Promise<ActionResult> {
  const id = n(fd, "id");
  if (!id) return fail("Cliente inválido. Atualize a tela.");
  return asUser(async (userId) => {
    const c = await db.customer.findFirst({ where: { id, userId }, select: { name: true } });
    if (!c) return fail("Cliente não encontrado. Atualize a tela.");
    await db.customer.delete({ where: { id } });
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

  return asUser(async (userId) => {
    const [customer, products] = await Promise.all([
      db.customer.findFirst({ where: { id: cid, userId }, select: { id: true } }),
      db.product.findMany({ where: { userId, id: { in: valid.map((i) => i.productId) } } }),
    ]);
    if (!customer) return fail("Cliente não encontrado. Atualize a tela.");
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
  return asUser(async (userId) => {
    const o = await db.order.findFirst({ where: { id, customer: { userId } } });
    if (!o) return fail("Item não encontrado. Atualize a tela.");
    await db.order.delete({ where: { id } });
    refresh(o.customerId);
    return success(`Item removido: ${o.quantity}x ${o.productName}.`);
  });
}

// ---------- pagamentos ----------
export async function markPaid(fd: FormData): Promise<ActionResult> {
  const customerId = n(fd, "customerId");
  const method = s(fd, "method");
  const amountStr = s(fd, "amount"); // valor digitado; vazio = quitar tudo
  if (!customerId) return fail("Cliente inválido. Atualize a tela.");
  if (!Object.hasOwn(METHODS, method)) return fail("Escolha a forma de pagamento.");
  const m = method as Method;

  return asUser(async (userId) => {
    if (!(await db.customer.findFirst({ where: { id: customerId, userId }, select: { id: true } })))
      return fail("Cliente não encontrado. Atualize a tela.");

    const result = await db.$transaction(async (tx) => {
      const open = await tx.order.findMany({ where: { customerId, paidAt: null } });
      if (!open.length) return { amount: 0, partial: false };

      const openTotal = open.reduce((sum, o) => sum + o.quantity * o.unitPrice, 0);
      // créditos parciais já registrados mas não vinculados a pedidos
      const unapplied = await tx.payment.findMany({
        where: { customerId, orders: { none: {} } },
        select: { amount: true },
      });
      const creditTotal = unapplied.reduce((s, p) => s + p.amount, 0);
      const netRemaining = Math.max(0, openTotal - creditTotal);

      const requested = amountStr ? parsePrice(amountStr) : netRemaining;
      if (requested <= 0) return { amount: 0, partial: false };

      const paidAt = new Date();

      if (requested >= netRemaining) {
        // Quitação completa: fecha todos os pedidos em aberto
        const payment = await tx.payment.create({
          data: { customerId, amount: requested, method: m, paidAt },
          select: { id: true },
        });
        await tx.order.updateMany({
          where: { id: { in: open.map((o) => o.id) } },
          data: { paidAt, paymentId: payment.id },
        });
        return { amount: requested, partial: false };
      } else {
        // Pagamento parcial: registra o valor sem fechar pedidos
        await tx.payment.create({ data: { customerId, amount: requested, method: m, paidAt } });
        return { amount: requested, partial: true };
      }
    });

    refresh(customerId);
    if (!result.amount) return { ok: true, kind: "info", msg: "Nada em aberto para este cliente." };
    if (result.partial)
      return { ok: true, msg: `${brl(result.amount)} recebido (${METHODS[m].label}). Saldo atualizado.` };
    return success(`Pagamento de ${brl(result.amount)} registrado (${METHODS[m].label}).`);
  });
}

export async function undoPayment(fd: FormData): Promise<ActionResult> {
  const id = n(fd, "id");
  if (!id) return fail("Pagamento inválido. Atualize a tela.");
  return asUser(async (userId) => {
    if (!(await db.payment.findFirst({ where: { id, customer: { userId } }, select: { id: true } })))
      return fail("Pagamento não encontrado. Atualize a tela.");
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
  const costRaw = s(fd, "cost");
  const data = {
    name: s(fd, "name").replace(/\s+/g, " "),
    price: parsePrice(s(fd, "price")),
    cost: costRaw ? parsePrice(costRaw) : null,
    active: fd.get("active") === "on",
  };
  if (!data.name) return fail("Informe o nome do produto.", "name");
  if (data.price <= 0) return fail("Preço inválido: digite o valor em reais, ex.: 8,00.", "price");
  if (data.cost !== null && data.cost <= 0)
    return fail("Custo inválido: digite quanto custa fazer uma unidade, ex.: 3,20, ou deixe em branco.", "cost");
  if (data.cost !== null && data.cost >= data.price)
    return fail(
      `O custo (${brl(data.cost)}) não pode ser maior ou igual ao preço de venda. Confira os valores.`,
      "cost",
    );
  return asUser(async (userId) => {
    if (id) {
      const { count } = await db.product.updateMany({ where: { id, userId }, data });
      if (!count) return fail("Produto não encontrado. Atualize a tela.");
    } else await db.product.create({ data: { ...data, userId } });
    revalidatePath("/produtos");
    const msg = id ? `${data.name} salvo: ${brl(data.price)}.` : `${data.name} cadastrado: ${brl(data.price)}.`;
    return success(msg, { redirectTo: "/produtos" });
  });
}

export async function toggleProduct(fd: FormData): Promise<ActionResult> {
  const id = n(fd, "id");
  if (!id) return fail("Produto inválido. Atualize a tela.");
  return asUser(async (userId) => {
    const p = await db.product.findFirst({ where: { id, userId } });
    if (!p) return fail("Produto não encontrado. Atualize a tela.");
    await db.product.update({ where: { id: p.id }, data: { active: !p.active } });
    revalidatePath("/produtos");
    return success(p.active ? `${p.name} desativado: não aparece mais nos pedidos.` : `${p.name} reativado.`);
  });
}

export async function deleteProduct(fd: FormData): Promise<ActionResult> {
  const id = n(fd, "id");
  if (!id) return fail("Produto inválido. Atualize a tela.");
  return asUser(async (userId) => {
    const p = await db.product.findFirst({ where: { id, userId }, include: { _count: { select: { orders: true } } } });
    if (!p) return fail("Produto não encontrado. Atualize a tela.");
    if (p._count.orders)
      return fail(
        `${p.name} já tem ${p._count.orders} venda(s) registrada(s) e não pode ser excluído. Desligue "Disponível para venda" para escondê-lo.`,
      );
    await db.product.delete({ where: { id } });
    revalidatePath("/produtos");
    return success(`${p.name} excluído.`, { redirectTo: "/produtos" });
  });
}

// ---------- despesas ----------
export async function addExpense(fd: FormData): Promise<ActionResult> {
  const description = s(fd, "description");
  const amount = parsePrice(s(fd, "amount"));
  const category = s(fd, "category");
  if (!description) return fail("Diga o que foi comprado, ex.: Chocolate 1kg.", "description");
  if (amount <= 0) return fail("Valor inválido: digite quanto custou em reais, ex.: 42,90.", "amount");
  if (!category) return fail("Escolha a categoria da despesa.", "category");
  const method = s(fd, "method");
  if (method && !Object.hasOwn(METHODS, method)) return fail("Forma de pagamento inválida.", "method");
  const date = s(fd, "date");
  if (date && date > brtNow().toISOString().slice(0, 10)) return fail("A data não pode ser no futuro.", "date");
  return asUser(async (userId) => {
    if (!isExpenseCategory(category)) {
      const cid = customCategoryId(category);
      if (!cid || !(await db.customCategory.findFirst({ where: { id: cid, userId, kind: "EXPENSE" } })))
        return fail("Categoria inválida. Escolha uma da lista.", "category");
    }
    const d = dateOrNow(date);
    await db.expense.create({
      data: { userId, description, amount, category, method: (method || null) as Method | null, date: d },
    });
    revalidatePath("/despesas");
    revalidatePath("/financeiro");
    // volta para o mês da despesa (pode ter sido lançada com data de outro mês)
    const ym = new Date(d.getTime() - 3 * 3600e3).toISOString().slice(0, 7);
    return success(`Despesa de ${brl(amount)} lançada.`, { redirectTo: `/despesas?m=${ym}` });
  });
}

export async function deleteExpense(fd: FormData): Promise<ActionResult> {
  const id = n(fd, "id");
  if (!id) return fail("Despesa inválida. Atualize a tela.");
  return asUser(async (userId) => {
    const e = await db.expense.findFirst({ where: { id, userId } });
    if (!e) return fail("Despesa não encontrada. Atualize a tela.");
    await db.expense.delete({ where: { id } });
    revalidatePath("/despesas");
    revalidatePath("/financeiro");
    return success(`Despesa excluída: ${e.description}.`);
  });
}

// ---------- categorias personalizadas ----------
const CATEGORY_PALETTE = ["#4F81BD", "#70AD47", "#ED7D31", "#F4B942", "#9B59B6", "#E74C3C", "#1ABC9C", "#F39C12"];

export async function addCustomCategory(fd: FormData): Promise<ActionResult> {
  const name = s(fd, "name").replace(/\s+/g, " ").trim();
  const kind = s(fd, "kind");
  if (name.length < 2) return fail("Nome muito curto: mínimo 2 letras.", "name");
  if (kind !== "EXPENSE" && kind !== "CUSTOMER_TYPE") return fail("Tipo inválido.");
  return asUser(async (userId) => {
    const dup = await db.customCategory.findFirst({
      where: { userId, kind, name: { equals: name, mode: "insensitive" } },
    });
    if (dup) return fail(`Já existe uma categoria chamada "${name}".`);
    const count = await db.customCategory.count({ where: { userId } });
    const color = CATEGORY_PALETTE[count % CATEGORY_PALETTE.length];
    const cat = await db.customCategory.create({
      data: { userId, name, color, kind },
      select: { id: true, name: true, color: true },
    });
    return success(`"${name}" adicionado.`, { data: cat });
  });
}

export async function deleteCustomCategory(fd: FormData): Promise<ActionResult> {
  const id = n(fd, "id");
  if (!id) return fail("Categoria inválida.");
  return asUser(async (userId) => {
    const cat = await db.customCategory.findFirst({ where: { id, userId }, select: { name: true, kind: true } });
    if (!cat) return fail("Categoria não encontrada.");
    if (cat.kind === "EXPENSE") {
      const count = await db.expense.count({ where: { userId, category: `c:${id}` } });
      if (count > 0) return fail(`"${cat.name}" está em uso em ${count} despesa(s). Reatribua antes de excluir.`);
    } else {
      const count = await db.customer.count({ where: { userId, type: `c:${id}` } });
      if (count > 0) return fail(`"${cat.name}" está em uso em ${count} cliente(s). Reatribua antes de excluir.`);
    }
    await db.customCategory.delete({ where: { id } });
    return success(`"${cat.name}" excluído.`);
  });
}

// ---------- config ----------
export async function savePix(fd: FormData): Promise<ActionResult> {
  const data = { pixKey: s(fd, "pixKey"), pixName: s(fd, "pixName"), pixCity: s(fd, "pixCity") };
  return asUser(async (userId) => {
    await db.settings.upsert({ where: { userId }, update: data, create: { userId, ...data } });
    revalidatePath("/config");
    revalidatePath("/cobranca");
    if (!data.pixKey)
      return {
        ok: true,
        kind: "warning",
        msg: "Salvo, mas sem chave PIX as cobranças vão sem o código.",
        redirectTo: "/config",
      };
    // celular com 10 dígitos (DDD + 8): quase sempre falta o 9
    if (/^\+55\d{10}$/.test(normalizePixKey(data.pixKey)))
      return {
        ok: true,
        kind: "warning",
        msg: "Salvo, mas a chave de celular tem só 10 dígitos. Celular tem 11 (DDD + 9 + número): confira se falta o 9.",
      };
    return success("Dados do PIX salvos.", { redirectTo: "/config" });
  });
}

export async function saveTemplate(fd: FormData): Promise<ActionResult> {
  const template = String(fd.get("template") ?? "");
  if (!template.trim()) return fail("A mensagem de cobrança não pode ficar vazia.", "template");
  return asUser(async (userId) => {
    await db.settings.upsert({ where: { userId }, update: { template }, create: { userId, template } });
    revalidatePath("/config");
    revalidatePath("/cobranca");
    return success("Mensagem de cobrança salva.", { redirectTo: "/config" });
  });
}

// ---------- perfil, senha e aparência ----------
export async function saveProfile(fd: FormData): Promise<ActionResult> {
  const ownerName = s(fd, "ownerName").replace(/\s+/g, " ");
  const email = s(fd, "email").toLowerCase();
  const name = s(fd, "name").replace(/\s+/g, " ");
  const city = s(fd, "city").replace(/\s+/g, " ");
  if (!isEmail(email)) return fail("E-mail inválido. Confira, ex.: voce@email.com.", "email");
  if (name.length < 2) return fail("Diga o nome da sua loja (ex.: Brownies da Ana).", "name");
  return asUser(async (userId) => {
    const other = await db.user.findFirst({ where: { email, id: { not: userId } }, select: { id: true } });
    if (other) return fail("Esse e-mail já é usado em outra conta.", "email");
    await db.user.update({ where: { id: userId }, data: { ownerName, email, name, city } });
    revalidatePath("/config");
    return success("Perfil salvo.", { redirectTo: "/config" });
  });
}

/** Tentativas de senha atual errada por conta (memória do servidor: freia chute em sequência). */
const pwFails = new Map<number, { n: number; until: number }>();

export async function changePassword(fd: FormData): Promise<ActionResult> {
  const current = String(fd.get("current") ?? "");
  const next = String(fd.get("next") ?? "");
  const confirm = String(fd.get("confirm") ?? "");
  if (!current) return fail("Digite sua senha atual.", "current");
  if (next.length < 8) return fail("A nova senha precisa ter pelo menos 8 caracteres.", "next");
  if (next === current) return fail("A nova senha precisa ser diferente da atual.", "next");
  if (next !== confirm) return fail("A confirmação não é igual à nova senha.", "confirm");
  return asUser(async (userId) => {
    const lock = pwFails.get(userId);
    if (lock && lock.until > Date.now())
      return fail("Muitas tentativas. Espere alguns minutos e tente de novo.", "current");
    const user = await db.user.findUniqueOrThrow({ where: { id: userId }, select: { passwordHash: true } });
    if (!(await checkPassword(current, user.passwordHash))) {
      const n = (lock?.n ?? 0) + 1;
      pwFails.set(userId, { n, until: n >= 5 ? Date.now() + 10 * 60e3 : 0 });
      return fail("Senha atual incorreta.", "current");
    }
    pwFails.delete(userId);
    await db.user.update({
      where: { id: userId },
      data: { passwordHash: await hashPassword(next), passwordChangedAt: new Date() },
    });
    // nova sessão neste aparelho; as dos outros aparelhos ficam mais antigas que a troca e caem
    await new Promise((r) => setTimeout(r, 1100));
    await startSession(userId);
    return success("Senha alterada. Os outros aparelhos vão pedir para entrar de novo.", { redirectTo: "/config" });
  });
}

export async function setTheme(theme: string): Promise<ActionResult> {
  if (!isTheme(theme)) return fail("Aparência inválida.");
  return asUser(async (userId) => {
    await db.user.update({ where: { id: userId }, data: { theme } });
    await setThemeCookie(theme);
    return success(
      theme === "dark"
        ? "Modo escuro ligado."
        : theme === "light"
          ? "Modo claro ligado."
          : "Aparência automática (do celular).",
    );
  });
}

// ---------- avaliação ----------
export async function saveReview(fd: FormData): Promise<ActionResult> {
  return asUser(async (userId) => {
    const rawScore = s(fd, "score");
    const score = rawScore ? Number(rawScore) : null;
    if (score !== null && (!Number.isInteger(score) || score < 0 || score > 10))
      return fail("Nota inválida.");
    const frequency = s(fd, "frequency");
    const features = s(fd, "features").split(",").filter(Boolean);
    const likes = s(fd, "likes").split(",").filter(Boolean);
    const suggestion = s(fd, "suggestion");
    await db.review.upsert({
      where: { userId },
      create: { userId, score, frequency, features, likes, suggestion },
      update: { score, frequency, features, likes, suggestion },
    });
    return success("Avaliação enviada! Obrigado pelo feedback.", { redirectTo: "/" });
  });
}

// ---------- envios ----------
/** cria as formas de entrega padrão na 1ª vez */
async function ensureMethods(userId: number) {
  if (await db.deliveryMethod.count({ where: { userId } })) return;
  await db.deliveryMethod.createMany({ data: DEFAULT_METHODS.map((m, i) => ({ ...m, userId, sort: i })) });
}

export async function setShipping(on: boolean): Promise<ActionResult> {
  return asUser(async (userId) => {
    if (on) await ensureMethods(userId);
    await db.settings.upsert({
      where: { userId },
      update: { shippingEnabled: !!on },
      create: { userId, shippingEnabled: !!on },
    });
    revalidatePath("/", "layout");
    return success(
      on ? "Envios ligados: os pedidos ganham entrega, endereço e data de postagem." : "Envios desligados.",
    );
  });
}

export async function saveShippingSettings(fd: FormData): Promise<ActionResult> {
  const originCep = onlyDigits(s(fd, "originCep"));
  const bufferDays = Math.floor(Number(s(fd, "bufferDays")));
  const reminderDays = s(fd, "reminders")
    .split(",")
    .map(Number)
    .filter((d) => REMINDER_OPTIONS.includes(d));
  const methods = s(fd, "methods")
    .split(",")
    .map((x) => x.split(":"))
    .map(([id, on]) => ({ id: toId(id), active: on === "1" }))
    .filter((m): m is { id: number; active: boolean } => !!m.id);
  if (originCep && originCep.length !== 8) return fail("CEP de origem tem 8 números, ex.: 38400-000.", "originCep");
  if (!Number.isInteger(bufferDays) || bufferDays < 0 || bufferDays > 30) return fail("Folga inválida (0 a 30 dias).");
  return asUser(async (userId) => {
    await ensureMethods(userId); // recria se as formas sumiram (ex.: após limpeza de migration)
    await db.$transaction([
      db.settings.upsert({
        where: { userId },
        update: {
          originCep,
          bufferDays,
          reminderDays,
          askFullName: fd.get("askFullName") === "on",
          askDocument: fd.get("askDocument") === "on",
        },
        create: { userId },
      }),
      ...methods.map((m) => db.deliveryMethod.updateMany({ where: { id: m.id, userId }, data: { active: m.active } })),
    ]);
    revalidatePath("/config");
    return success("Configurações de envio salvas.", { redirectTo: "/config" });
  });
}

export async function addDeliveryMethod(fd: FormData): Promise<ActionResult> {
  const name = s(fd, "name").replace(/\s+/g, " ");
  const kind = s(fd, "kind");
  if (name.length < 2) return fail("Diga o nome da forma de entrega, ex.: Jadlog.", "name");
  if (!isDeliveryKind(kind)) return fail("Escolha o tipo: retirada, entrega local ou envio.", "kind");
  return asUser(async (userId) => {
    const dup = await db.deliveryMethod.findFirst({ where: { userId, name: { equals: name, mode: "insensitive" } } });
    if (dup) return fail(`Já existe "${name}".`, "name");
    const count = await db.deliveryMethod.count({ where: { userId } });
    const m = await db.deliveryMethod.create({
      data: { userId, name, kind, sort: count },
      select: { id: true, name: true, kind: true, active: true },
    });
    revalidatePath("/config/envios");
    return success(`"${name}" adicionada.`, { data: m });
  });
}

/**
 * Lança uma venda com entrega: itens + (frete como linha extra) + Shipment, tudo com o mesmo saleId.
 * Também salva o endereço no cliente (para o próximo pedido vir preenchido).
 */
export async function addShippedSale(input: {
  customerId: number;
  items: { productId: number; quantity: number }[];
  methodId: number;
  dueDay: string;
  shippingDays: number;
  bufferDays: number;
  postDay: string;
  fee: string;
  address: {
    recipient: string;
    document: string;
    cep: string;
    street: string;
    number: string;
    district: string;
    city: string;
    uf: string;
  };
}): Promise<ActionResult> {
  const cid = toId(input?.customerId);
  const methodId = toId(input?.methodId);
  if (!cid) return fail("Cliente inválido. Atualize a tela.");
  if (!methodId) return fail("Escolha a forma de entrega.");
  const valid = (Array.isArray(input.items) ? input.items : [])
    .map((i) => ({ productId: toId(i?.productId), quantity: Math.floor(Number(i?.quantity)) }))
    .filter((i): i is { productId: number; quantity: number } => !!i.productId && i.quantity > 0);
  if (!valid.length) return fail("Adicione ao menos um produto.");
  const day = /^\d{4}-\d{2}-\d{2}$/;
  const dueDay = day.test(input.dueDay ?? "") ? input.dueDay : "";
  const fee = parsePrice(String(input.fee ?? ""));
  const a = input.address ?? ({} as typeof input.address);
  const clean = (v: unknown) =>
    String(v ?? "")
      .trim()
      .replace(/\s+/g, " ");
  const address = {
    recipient: clean(a.recipient),
    document: onlyDigits(clean(a.document)),
    cep: onlyDigits(clean(a.cep)),
    street: clean(a.street),
    number: clean(a.number),
    district: clean(a.district),
    city: clean(a.city),
    uf: clean(a.uf).toUpperCase().slice(0, 2),
  };

  return asUser(async (userId) => {
    const [customer, products, method, settings] = await Promise.all([
      db.customer.findFirst({ where: { id: cid, userId } }),
      db.product.findMany({ where: { userId, id: { in: valid.map((i) => i.productId) } } }),
      db.deliveryMethod.findFirst({ where: { id: methodId, userId } }),
      getSettings(userId),
    ]);
    if (!customer) return fail("Cliente não encontrado. Atualize a tela.");
    if (!method) return fail("Forma de entrega não encontrada. Atualize a tela.");
    const byId = new Map(products.map((p) => [p.id, p] as const));
    if (valid.some((i) => !byId.has(i.productId))) return fail("Algum produto não existe mais. Atualize a tela.");

    const ship = method.kind === "SHIPPING";
    if (!dueDay) return fail(ship ? "Informe a data de entrega/evento." : "Informe a data de entrega.", "dueDay");
    let post: string | null = null;
    const shippingDays = Math.max(0, Math.floor(Number(input.shippingDays) || 0));
    const bufferDays = Math.max(0, Math.floor(Number(input.bufferDays) || 0));
    if (ship) {
      if (!address.cep || address.cep.length !== 8) return fail("Informe o CEP de entrega (8 números).", "cep");
      if (!address.street || !address.number) return fail("Complete o endereço: rua e número.", "number");
      if (settings.askFullName && !address.recipient)
        return fail("Informe o nome completo de quem recebe.", "recipient");
      if (settings.askDocument && address.document.length !== 11 && address.document.length !== 14)
        return fail("Informe o CPF (11 números) ou CNPJ (14) de quem recebe.", "document");
      post = day.test(input.postDay ?? "") ? input.postDay : calcPostDay(dueDay, shippingDays, bufferDays);
    }

    const createdAt = new Date();
    const itemsTotal = valid.reduce((sum, i) => sum + byId.get(i.productId)!.price * i.quantity, 0);
    const total = itemsTotal + fee;

    const shipment = await db.$transaction(async (tx) => {
      const created = await tx.order.createManyAndReturn({
        select: { id: true },
        data: [
          ...valid.map((i) => {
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
          ...(fee > 0
            ? [
                {
                  customerId: cid,
                  productId: null,
                  productName: `Frete · ${method.name}`,
                  unitPrice: fee,
                  quantity: 1,
                  createdAt,
                },
              ]
            : []),
        ],
      });
      const ids = created.map((o) => o.id);
      const saleId = Math.min(...ids);
      await tx.order.updateMany({ where: { id: { in: ids } }, data: { saleId } });
      if (ship)
        await tx.customer.update({
          where: { id: cid },
          data: {
            fullName: address.recipient || customer.fullName,
            document: address.document || customer.document,
            cep: address.cep,
            street: address.street,
            number: address.number,
            district: address.district,
            city: address.city,
            uf: address.uf,
          },
        });
      return tx.shipment.create({
        data: {
          customerId: cid,
          saleId,
          deliveryMethodId: method.id,
          methodName: method.name,
          kind: method.kind,
          dueDate: dayToDate(dueDay),
          shippingDays: ship ? shippingDays : null,
          bufferDays: ship ? bufferDays : null,
          postDate: post ? dayToDate(post) : null,
          shippingFee: fee,
          ...(ship
            ? address
            : { recipient: "", document: "", cep: "", street: "", number: "", district: "", city: "", uf: "" }),
        },
        select: { id: true },
      });
    });

    const pix = settings.pixKey
      ? pixPayload({ key: settings.pixKey, name: settings.pixName, city: settings.pixCity, cents: total })
      : "";
    const message = confirmationMessage({
      customerName: customer.name,
      items: valid.map((i) => {
        const p = byId.get(i.productId)!;
        return { qty: i.quantity, name: p.name, total: p.price * i.quantity };
      }),
      methodName: method.name,
      kind: method.kind,
      fee,
      total,
      dueDay,
      postDay: post,
      address: ship ? address : null,
      pixKey: settings.pixKey,
      hasPix: !!pix,
    });
    refresh(cid);
    return success(`Pedido de ${brl(total)} lançado com ${method.name}.`, {
      data: { shipmentId: shipment.id, message, pix, phone: customer.phone },
    });
  });
}

export async function setShipmentStatus(fd: FormData): Promise<ActionResult> {
  const id = n(fd, "id");
  const status = s(fd, "status");
  const tracking = s(fd, "trackingCode");
  if (!id) return fail("Pedido inválido. Atualize a tela.");
  if (!Object.hasOwn(STATUS, status)) return fail("Status inválido.");
  return asUser(async (userId) => {
    const sh = await db.shipment.findFirst({
      where: { id, customer: { userId } },
      select: { id: true, customerId: true },
    });
    if (!sh) return fail("Pedido não encontrado. Atualize a tela.");
    await db.shipment.update({
      where: { id },
      data: { status: status as StatusKey, ...(fd.has("trackingCode") && { trackingCode: tracking }) },
    });
    refresh(sh.customerId);
    return success(`Pedido marcado como ${STATUS[status as StatusKey].toLowerCase()}.`);
  });
}

export async function savePostDate(fd: FormData): Promise<ActionResult> {
  const id = n(fd, "id");
  const day = s(fd, "postDay");
  if (!id) return fail("Pedido inválido. Atualize a tela.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return fail("Data inválida.", "postDay");
  return asUser(async (userId) => {
    const sh = await db.shipment.findFirst({ where: { id, customer: { userId } }, select: { customerId: true } });
    if (!sh) return fail("Pedido não encontrado. Atualize a tela.");
    await db.shipment.update({ where: { id }, data: { postDate: dayToDate(day) } });
    refresh(sh.customerId);
    return success("Data de postagem atualizada.");
  });
}
