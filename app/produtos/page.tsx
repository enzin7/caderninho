import { db } from "@/lib/db";
import { brl } from "@/lib/format";
import { saveProduct, toggleProduct } from "@/app/actions";
import Submit from "@/components/Submit";
import ActionForm from "@/components/ActionForm";

export const dynamic = "force-dynamic";

export default async function Produtos() {
  const products = await db.product.findMany({ orderBy: [{ active: "desc" }, { name: "asc" }] });
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Produtos</h1>

      <ActionForm action={saveProduct} resetOnSuccess className="card space-y-3">
        <h2 className="font-bold">Novo produto</h2>
        <input name="name" className="input" placeholder="Ex: Brownie tradicional" required />
        <input name="price" className="input" placeholder="Preço (ex: 8,00)" inputMode="decimal" required />
        <Submit className="btn w-full">Cadastrar</Submit>
      </ActionForm>

      {products.map((p) => (
        <details key={p.id} className={`card ${p.active ? "" : "opacity-50"}`}>
          <summary className="flex cursor-pointer list-none items-center justify-between">
            <span className="font-semibold">
              {p.name} {!p.active && <span className="text-xs font-normal">(inativo)</span>}
            </span>
            <span className="font-bold">{brl(p.price)}</span>
          </summary>
          <ActionForm action={saveProduct} className="mt-3 space-y-2">
            <input type="hidden" name="id" value={p.id} />
            <input name="name" className="input" defaultValue={p.name} required />
            <input
              name="price"
              className="input"
              defaultValue={(p.price / 100).toFixed(2).replace(".", ",")}
              inputMode="decimal"
              required
            />
            <Submit className="btn w-full">Salvar</Submit>
          </ActionForm>
          <ActionForm action={toggleProduct} className="mt-2">
            <input type="hidden" name="id" value={p.id} />
            <Submit className="w-full py-2 text-sm text-stone-500">{p.active ? "Desativar" : "Reativar"}</Submit>
          </ActionForm>
        </details>
      ))}
    </div>
  );
}
