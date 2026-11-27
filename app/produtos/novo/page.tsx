import { requireUser } from "@/lib/auth";
import { BackBar } from "@/components/Header";
import ProductForm from "@/components/ProductForm";

export const dynamic = "force-dynamic";

export default async function NovoProduto() {
  await requireUser();
  return (
    <div className="flex flex-col gap-4">
      <BackBar href="/produtos" title="Novo produto" />
      <ProductForm />
    </div>
  );
}
