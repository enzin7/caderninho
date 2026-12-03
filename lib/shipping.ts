// Envios: datas de postagem, endereço, mensagem de confirmação e lembretes (.ics).
import { brl } from "./format";

export const DELIVERY_KINDS = {
  PICKUP: { label: "Retirada", hint: "Cliente busca" },
  LOCAL: { label: "Entrega local", hint: "Você entrega na cidade" },
  SHIPPING: { label: "Envio", hint: "Envio com postagem" },
} as const;
export type DeliveryKindKey = keyof typeof DELIVERY_KINDS;
export const isDeliveryKind = (v: string): v is DeliveryKindKey => Object.hasOwn(DELIVERY_KINDS, v);

/** formas criadas na 1ª vez que "Faço envios" é ligado (Retirada e Correios já ligadas) */
export const DEFAULT_METHODS: { name: string; kind: DeliveryKindKey; active: boolean }[] = [
  { name: "Retirada", kind: "PICKUP", active: true },
  { name: "Entrega local", kind: "LOCAL", active: false },
  { name: "Correios", kind: "SHIPPING", active: true },
  { name: "Transportadora", kind: "SHIPPING", active: false },
  { name: "Motoboy", kind: "LOCAL", active: false },
];

export const STATUS = {
  CONFIRMADO: "Confirmado",
  EM_PRODUCAO: "Em produção",
  PRONTO: "Pronto",
  EMBALADO: "Embalado",
  POSTADO: "Postado",
  ENTREGUE: "Entregue",
  CANCELADO: "Cancelado",
} as const;
export type StatusKey = keyof typeof STATUS;

/** sequência de status por tipo de entrega (retirada/local pulam Embalado e Postado) */
export const statusFlow = (kind: DeliveryKindKey): StatusKey[] =>
  kind === "SHIPPING"
    ? ["CONFIRMADO", "EM_PRODUCAO", "EMBALADO", "POSTADO", "ENTREGUE"]
    : ["CONFIRMADO", "EM_PRODUCAO", "PRONTO", "ENTREGUE"];

const DAY = 864e5;
const WEEKDAYS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

/** "2026-12-29" -> Date ao meio-dia de Brasília */
export const dayToDate = (d: string) => new Date(`${d}T12:00:00-03:00`);
/** Date -> "2026-12-29" (dia em Brasília) */
export const dateToDay = (d: Date) => new Date(d.getTime() - 3 * 3600e3).toISOString().slice(0, 10);
export const todayDay = () => dateToDay(new Date());

/** postar até = data de entrega − prazo do frete − folga */
export function postDay(dueDay: string, shippingDays: number, bufferDays: number) {
  return dateToDay(new Date(dayToDate(dueDay).getTime() - (shippingDays + bufferDays) * DAY));
}

const dow = (day: string) => dayToDate(day).getUTCDay();
export const isWeekend = (day: string) => dow(day) === 0 || dow(day) === 6;

/** "seg, 21/12" */
export function shortDay(day: string) {
  const [, m, d] = day.split("-");
  return `${WEEKDAYS[dow(day)]}, ${d}/${m}`;
}
/** "29/12/2026" */
export function fullDay(day: string) {
  const [y, m, d] = day.split("-");
  return `${d}/${m}/${y}`;
}
/** dias inteiros de hoje até `day` (negativo = passou) */
export const daysFromToday = (day: string) =>
  Math.round((dayToDate(day).getTime() - dayToDate(todayDay()).getTime()) / DAY);

export const onlyDigits = (v: string) => v.replace(/\D/g, "");
/** "12245000" -> "12245-000" */
export const fmtCep = (v: string) => {
  const d = onlyDigits(v).slice(0, 8);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
};
/** CPF/CNPJ mascarado para listas: "***.481.220-**" */
export function maskDocument(doc: string) {
  const d = onlyDigits(doc);
  if (d.length === 11) return `***.${d.slice(3, 6)}.${d.slice(6, 9)}-**`;
  if (d.length === 14) return `**.${d.slice(2, 5)}.${d.slice(5, 8)}/****-**`;
  return d ? "***" : "";
}
/** CPF/CNPJ completo formatado (vai na confirmação para o cliente conferir) */
export function fmtDocument(doc: string) {
  const d = onlyDigits(doc);
  if (d.length === 11) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
  if (d.length === 14) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
  return d;
}

export type Address = {
  recipient: string;
  document: string;
  cep: string;
  street: string;
  number: string;
  district: string;
  city: string;
  uf: string;
};

/** linhas do endereço para mostrar: ["Rua X, 120 · apto 12", "Bairro", "Cidade/UF", "CEP 12245-000"] */
export function addressLines(a: Address) {
  return [
    [a.street, a.number].filter(Boolean).join(", "),
    a.district,
    [a.city, a.uf].filter(Boolean).join("/"),
    a.cep ? `CEP ${fmtCep(a.cep)}` : "",
  ].filter(Boolean);
}

/** Mensagem de confirmação do pedido (vai no WhatsApp; o PIX copia e cola segue na 2ª mensagem). */
export function confirmationMessage(p: {
  customerName: string;
  items: { qty: number; name: string; total: number }[];
  methodName: string;
  kind: DeliveryKindKey;
  fee: number;
  total: number;
  dueDay: string | null;
  postDay: string | null;
  address: Address | null;
  pixKey: string;
  hasPix: boolean;
}) {
  const lines = [
    `*Pedido ${p.customerName.split(" ")[0]}*`,
    "",
    ...p.items.map((i) => `• ${i.qty}x ${i.name} — ${brl(i.total)}`),
  ];
  lines.push("", `*Entrega:* ${p.methodName}${p.fee ? ` · frete ${brl(p.fee)}` : ""}`);
  lines.push("", `*Valor total:* ${brl(p.total)}`);
  if (p.dueDay) lines.push("", `*Data de entrega:* ${fullDay(p.dueDay)}`);
  if (p.kind === "SHIPPING" && p.postDay) lines.push(`*Data de postagem:* ${fullDay(p.postDay)}`);
  if (p.address) {
    const a = addressLines(p.address);
    if (a.length) lines.push("", "*Endereço de entrega:*", ...a);
    const who = [p.address.recipient, p.address.document ? fmtDocument(p.address.document) : ""].filter(Boolean);
    if (who.length) lines.push("", "*Destinatário:*", ...who);
  }
  if (p.pixKey) lines.push("", `*Chave PIX:* ${p.pixKey}`);
  if (p.hasPix) lines.push("👇 _o código copia e cola vem na próxima mensagem_");
  lines.push("", "Confere se está tudo certinho? 😊");
  return lines.join("\n");
}

const icsEscape = (s: string) =>
  s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
const icsDate = (d: Date) =>
  d
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");

/** Evento às 9h (Brasília) no dia `day`, com um alarme para cada dia de `reminders` antes. */
export function buildIcs(p: { uid: string; day: string; title: string; description: string; reminders: number[] }) {
  const start = new Date(`${p.day}T09:00:00-03:00`);
  const end = new Date(start.getTime() + 3600e3);
  const alarms = [...new Set(p.reminders)]
    .filter((d) => Number.isInteger(d) && d >= 0)
    .sort((a, b) => b - a)
    .flatMap((d) => [
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      `DESCRIPTION:${icsEscape(p.title)}`,
      `TRIGGER:${d === 0 ? "-PT0M" : `-P${d}D`}`,
      "END:VALARM",
    ]);
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Caderninho//Envios//PT-BR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${p.uid}`,
    `DTSTAMP:${icsDate(new Date())}`,
    `DTSTART:${icsDate(start)}`,
    `DTEND:${icsDate(end)}`,
    `SUMMARY:${icsEscape(p.title)}`,
    `DESCRIPTION:${icsEscape(p.description)}`,
    ...alarms,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

/** "No dia" / "Véspera" / "7 dias" */
export const reminderLabel = (d: number) => (d === 0 ? "No dia" : d === 1 ? "Véspera" : `${d} dias`);
export const REMINDER_OPTIONS = [14, 7, 5, 3, 1, 0];
