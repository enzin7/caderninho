// Meses no fuso de Brasília (UTC-3, sem horário de verão)
const OFFSET = 3 * 3600e3;

export const brtNow = () => new Date(Date.now() - OFFSET);
export const brtDay = (d: Date) => new Date(d.getTime() - OFFSET).getUTCDate();
export const brtMonth = (d: Date) => new Date(d.getTime() - OFFSET).getUTCMonth(); // 0-11

export function yearRange(y?: string) {
  const cur = brtNow().toISOString().slice(0, 4);
  const year = y && /^\d{4}$/.test(y) ? y : cur;
  const n = Number(year);
  const start = new Date(Date.UTC(n, 0, 1, 3));
  const end = new Date(Date.UTC(n + 1, 0, 1, 3));
  return { year, start, end, prev: String(n - 1), next: String(n + 1), isCurrent: year === cur };
}

export function monthRange(m?: string) {
  const cur = brtNow().toISOString().slice(0, 7);
  const ym = m && /^\d{4}-\d{2}$/.test(m) ? m : cur;
  const [y, mo] = ym.split("-").map(Number);
  const start = new Date(Date.UTC(y, mo - 1, 1, 3));
  const end = new Date(Date.UTC(y, mo, 1, 3));
  const prev = new Date(Date.UTC(y, mo - 2, 1)).toISOString().slice(0, 7);
  const next = new Date(Date.UTC(y, mo, 1)).toISOString().slice(0, 7);
  const days = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  const label = start.toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: "America/Sao_Paulo" });
  return { ym, start, end, prev, next, days, label, isCurrent: ym === cur };
}
