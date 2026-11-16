import { db, getSettings } from "./db";
import { brl } from "./format";
import { pixPayload } from "./pix";

export type Bill = {
  id: string;
  name: string;
  phone: string;
  total: number;
  count: number;
  message: string;
  waUrl: string;
};

export async function getBills(customerId?: string): Promise<Bill[]> {
  const [settings, customers] = await Promise.all([
    getSettings(),
    db.customer.findMany({
      where: { id: customerId, orders: { some: { paidAt: null } } },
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
      .replaceAll("{pix}", pix);
    return {
      id: c.id,
      name: c.name,
      phone: c.phone,
      total,
      count: c.orders.length,
      message,
      waUrl: `https://wa.me/${c.phone}?text=${encodeURIComponent(message)}`,
    };
  });
}
