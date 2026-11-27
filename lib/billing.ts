import { db, getSettings } from "./db";
import { brl, waLink } from "./format";
import { pixPayload } from "./pix";

export type Bill = {
  id: number;
  name: string;
  phone: string;
  total: number;
  count: number;
  /** data do pedido em aberto mais antigo */
  since: Date;
  /** 1ª mensagem (cobrança); no lugar de {pix} vai um aviso de que o código vem a seguir */
  message: string;
  /** 2ª mensagem: só o código PIX copia e cola ("" se não há chave configurada) */
  pix: string;
  waUrl: string;
};

/** texto que substitui {pix} na 1ª mensagem: o código vai sozinho na 2ª, para copiar fácil */
export const PIX_NEXT_NOTICE = "👇 _o código vem na próxima mensagem, é só copiar_";

/** Cobranças em aberto da conta `userId` (ou só do cliente `customerId`). */
export async function getBills(userId: number, customerId?: number): Promise<Bill[]> {
  const [settings, customers] = await Promise.all([
    getSettings(userId),
    db.customer.findMany({
      where: { userId, id: customerId, orders: { some: { paidAt: null } } },
      include: { orders: { where: { paidAt: null }, orderBy: { createdAt: "asc" } } },
      orderBy: { name: "asc" },
    }),
  ]);

  return customers.map((c) => {
    // agrupa itens iguais (mesmo produto e preço)
    const map = new Map<string, { name: string; qty: number; price: number }>();
    for (const o of c.orders) {
      const k = `${o.productId}:${o.unitPrice}`;
      const cur = map.get(k) ?? { name: o.productName, qty: 0, price: o.unitPrice };
      cur.qty += o.quantity;
      map.set(k, cur);
    }
    const items = [...map.values()];
    const total = items.reduce((s, i) => s + i.qty * i.price, 0);
    const itens = items.map((i) => `• ${i.qty}x ${i.name} — ${brl(i.qty * i.price)}`).join("\n");
    const pix = settings.pixKey
      ? pixPayload({ key: settings.pixKey, name: settings.pixName, city: settings.pixCity, cents: total })
      : "";
    const message = settings.template
      .replaceAll("{nome}", c.name.split(" ")[0])
      .replaceAll("{itens}", itens)
      .replaceAll("{total}", brl(total))
      .replaceAll("{chave}", settings.pixKey)
      .replaceAll("{pix}", pix ? PIX_NEXT_NOTICE : "");
    return {
      id: c.id,
      name: c.name,
      phone: c.phone,
      total,
      count: c.orders.length,
      since: c.orders[0].createdAt,
      message,
      pix,
      waUrl: waLink(c.phone, message),
    };
  });
}
