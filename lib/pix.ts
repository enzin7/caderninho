// Gera o "PIX copia e cola" (BR Code estático) com valor.
const f = (id: string, v: string) => id + String(v.length).padStart(2, "0") + v;

const clean = (s: string, max: number) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9 ]/g, "")
    .trim()
    .slice(0, max)
    .toUpperCase() || "X";

export function crc16(s: string) {
  let crc = 0xffff;
  for (const b of new TextEncoder().encode(s)) {
    crc ^= b << 8;
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export function normalizePixKey(key: string) {
  const k = key.trim();
  if (k.includes("@")) return k.toLowerCase();
  if (/^[0-9a-f-]{36}$/i.test(k)) return k.toLowerCase(); // aleatória
  const d = k.replace(/\D/g, "");
  if (k.startsWith("+")) return "+" + d;
  if (d.length === 14) return d; // CNPJ
  if (d.length === 11 && !/^\d{2}9/.test(d)) return d; // CPF
  if (d.length === 11 || d.length === 10) return "+55" + d; // celular
  if (d.length === 13 && d.startsWith("55")) return "+" + d;
  return k;
}

export function pixPayload({ key, name, city, cents }: { key: string; name: string; city: string; cents: number }) {
  const p =
    f("00", "01") +
    f("26", f("00", "br.gov.bcb.pix") + f("01", normalizePixKey(key))) +
    f("52", "0000") +
    f("53", "986") +
    (cents > 0 ? f("54", (cents / 100).toFixed(2)) : "") +
    f("58", "BR") +
    f("59", clean(name, 25)) +
    f("60", clean(city, 15)) +
    f("62", f("05", "***")) +
    "6304";
  return p + crc16(p);
}
