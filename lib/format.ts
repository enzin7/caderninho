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

export const fmtDate = (d: Date) =>
  d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" });
