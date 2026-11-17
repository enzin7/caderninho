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

/** DDDs válidos no Brasil (Anatel) */
const DDDS = new Set(
  "11 12 13 14 15 16 17 18 19 21 22 24 27 28 31 32 33 34 35 37 38 41 42 43 44 45 46 47 48 49 51 53 54 55 61 62 63 64 65 66 67 68 69 71 73 74 75 77 79 81 82 83 84 85 86 87 88 89 91 92 93 94 95 96 97 98 99".split(
    " ",
  ),
);

const fmtLocal = (n: string) => (n.length > 4 ? `${n.slice(0, -4)}-${n.slice(-4)}` : n);

/**
 * Telefone opcional do formulário. Devolve `{ phone }` ("" = sem WhatsApp, senão "55DDDNUMERO")
 * ou `{ error }` explicando o que está errado, com exemplo a partir do que foi digitado.
 */
export function checkPhone(raw: string): { phone: string } | { error: string } {
  const v = raw.trim();
  if (!v) return { phone: "" };
  if (/[a-zA-Z]/.test(v)) return { error: "O WhatsApp tem letras. Digite só números, ex.: 34 99999-9999." };
  let d = v.replace(/\D/g, "").replace(/^0+/, ""); // "034 ..." -> "34 ..."
  if (!d) return { error: "Digite o número do WhatsApp com DDD, ex.: 34 99999-9999, ou deixe em branco." };
  if ((d.length === 12 || d.length === 13) && d.startsWith("55")) d = d.slice(2); // +55 do Brasil

  const n = d.length;
  if (n < 8) return { error: `Número curto demais: tem ${n} dígito(s). Digite DDD + número, ex.: 34 99999-9999.` };
  if (n === 8 || n === 9)
    return { error: `Faltou o DDD: digite os 2 números da cidade antes, ex.: 34 ${fmtLocal(d)}.` };
  if (n > 11)
    return {
      error: `Número longo demais: tem ${n} dígitos. O certo é DDD + número (11 dígitos no celular), ex.: 34 99999-9999.`,
    };

  const ddd = d.slice(0, 2);
  const local = d.slice(2);
  if (!DDDS.has(ddd)) return { error: `O DDD ${ddd} não existe. Confira os 2 primeiros números (ex.: 34).` };
  if (n === 11 && local[0] !== "9")
    return {
      error: `Celular com 11 dígitos começa com 9 depois do DDD (ex.: ${ddd} 9${fmtLocal(local.slice(1))}). Confira o número.`,
    };
  if (n === 10 && /[6-9]/.test(local[0]))
    return {
      error: `Parece celular sem o 9: depois do DDD vem o 9 e mais 8 números. Ex.: ${ddd} 9${fmtLocal(local)}.`,
    };
  return { phone: "55" + d }; // 11 dígitos = celular; 10 começando com 2-5 = fixo (WhatsApp Business)
}

export function prettyPhone(d: string) {
  if (!d) return "Sem WhatsApp";
  const m = d.match(/^55(\d{2})(\d{4,5})(\d{4})$/);
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : d;
}

/** link do WhatsApp; sem telefone abre o WhatsApp para escolher o contato */
export const waLink = (phone: string, text?: string) =>
  `https://wa.me/${phone}${text ? `?text=${encodeURIComponent(text)}` : ""}`;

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
  SUPERVISOR: { label: "Supervisor", color: "bg-rose-100 text-rose-800" },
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
