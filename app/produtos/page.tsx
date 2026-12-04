import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { brl, margin } from "@/lib/format";
import { monthRange } from "@/lib/month";
import { TopBar } from "@/components/Header";
import { IconPlus } from "@/components/Icons";
import ProductToggle from "@/components/ProductToggle";

export const dynamic = "force-dynamic";

export default async function Produtos() {
  const userId = await requireUser();
  const r = monthRange();
  const [products, sold] = await Promise.all([
    db.product.findMany({ where: { userId }, orderBy: [{ active: "desc" }, { name: "asc" }] }),
    db.order.groupBy({
      by: ["productId"],
      where: { product: { userId }, createdAt: { gte: r.start, lt: r.end } },
      _sum: { quantity: true },
    }),
  ]);
  const units = new Map(sold.map((s) => [s.productId, s._sum.quantity ?? 0]));
  const active = products.filter((p) => p.active).length;
  const month = r.label.split(" ")[0];

  return (
    <div className="flex flex-col gap-3.5">
      <TopBar />
      <div className="flex items-end justify-between">
        <h1 className="h1">Produtos</h1>
        <span className="num text-[13px] text-muted">
          {active} {active === 1 ? "ativo" : "ativos"}
        </span>
      </div>
      <p className="-mt-1.5 text-[13px] leading-snug text-muted">
        Informe o custo de cada unidade para ver a margem de lucro.
      </p>

      {products.length === 0 && (
        <div className="card p-5 text-center text-sm text-muted">
          Nenhum produto ainda. Cadastre o que você vende para lançar pedidos.
        </div>
      )}

      <div className="flex flex-col gap-2">
        {products.map((p) => {
          const m = margin(p.price, p.cost);
          const n = units.get(p.id) ?? 0;
          return (
            <div key={p.id} className={`card flex flex-col gap-2 px-3.5 py-3 ${p.active ? "" : "opacity-60"}`}>
              <div className="flex items-start gap-3">
                <Link href={`/produtos/${p.id}`} className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold">{p.name}</span>
                  <span className="num mt-0.5 block text-xs text-muted">
                    {p.active
                      ? `${n} ${n === 1 ? "vendido" : "vendidos"} em ${month}`
                      : "Inativo · não aparece no pedido"}
                  </span>
                </Link>
                <span className="num font-display text-lg font-bold tracking-[-0.01em]">{brl(p.price)}</span>
              </div>
              <div className="flex items-center gap-2.5 border-t border-line-2 pt-2">
                <Link href={`/produtos/${p.id}`} className="num flex-1 text-[13px] text-ink-2">
                  {m ? (
                    <>
                      custo {brl(p.cost!)} · <span className={`font-semibold ${m.tone}`}>margem {m.pct}%</span>
                    </>
                  ) : (
                    <span className="text-muted underline">informar custo</span>
                  )}
                </Link>
                <ProductToggle id={p.id} name={p.name} active={p.active} />
              </div>
            </div>
          );
        })}
      </div>

      <Link href="/produtos/novo" className="fab bg-accent text-on-accent">
        <IconPlus />
        Novo produto
      </Link>
    </div>
  );
}
