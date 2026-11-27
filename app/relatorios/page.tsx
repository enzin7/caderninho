import { redirect } from "next/navigation";

// Os relatórios agora ficam no Resumo do Financeiro (vendas por dia, mais vendidos, quem mais comprou).
export default async function Relatorios({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  redirect(m ? `/financeiro?m=${encodeURIComponent(m)}` : "/financeiro");
}
