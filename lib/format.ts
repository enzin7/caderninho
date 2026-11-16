/** id vindo de formulário/URL/cliente -> inteiro positivo, ou null se inválido */
export function toId(v: unknown): number | null {
  const n = typeof v === "number" ? v : /^\d+$/.test(String(v ?? "").trim()) ? Number(String(v).trim()) : NaN;
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

export const brl = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** "12,50" | "12.50" | "12" -> 1250 */
export function parsePrice(v: string) {
  const n = Number(
    v
      .replace(/[^\d,.-]/g, "")
      .replace(/\.(?=\d{3}(\D|$))/g, "")
      .replace(",", "."),
  );
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
}

/** só dígitos, com 55 na frente */
export function normalizePhone(v: string) {
  let d = v.replace(/\D/g, "");
  if (d.length === 10 || d.length === 11) d = "55" + d;
  return d;
}

export function prettyPhone(d: string) {
  const m = d.match(/^55(\d{2})(\d{4,5})(\d{4})$/);
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : d;
}

export const METHODS = {
  PIX: { label: "PIX", icon: "⚡", color: "bg-teal-500" },
  DINHEIRO: { label: "Dinheiro", icon: "💵", color: "bg-green-600" },
  CARTAO: { label: "Cartão", icon: "💳", color: "bg-indigo-500" },
  OUTRO: { label: "Outro", icon: "🔁", color: "bg-stone-400" },
} as const;
export type Method = keyof typeof METHODS;

/** vínculo do cliente com a empresa */
export const CUSTOMER_TYPES = {
  ESTAGIARIO: { label: "Estagiário", color: "bg-sky-100 text-sky-800" },
  JOVEM_APRENDIZ: { label: "Jovem Aprendiz", color: "bg-violet-100 text-violet-800" },
  CLT: { label: "CLT", color: "bg-emerald-100 text-emerald-800" },
  EXTERNO: { label: "Externo", color: "bg-stone-100 text-stone-600" },
} as const;
export type CustomerType = keyof typeof CUSTOMER_TYPES;
export const EXPENSE_CATEGORIES = {
  INGREDIENTE: { label: "Ingredientes", icon: "🥚", color: "bg-amber-500" },
  EMBALAGEM: { label: "Embalagens", icon: "📦", color: "bg-sky-500" },
  OUTRO: { label: "Outros", icon: "🧾", color: "bg-stone-400" },
} as const;
export type ExpenseCategory = keyof typeof EXPENSE_CATEGORIES;
export const isExpenseCategory = (v: string): v is ExpenseCategory => Object.hasOwn(EXPENSE_CATEGORIES, v);

export const isCustomerType = (v: string): v is CustomerType => Object.hasOwn(CUSTOMER_TYPES, v);

export const fmtDate = (d: Date) =>
  d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" });
