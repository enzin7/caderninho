"use client";

import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
import type { Bill } from "@/lib/billing";
import { brl, fmtTime, METHODS, shortName, type Method } from "@/lib/format";
import { brtNow } from "@/lib/month";
import PayButton from "./PayButton";
import SendBill from "./SendBill";
import { IconSend } from "./Icons";

// Marcas de "enviada" ficam no aparelho, por mês (fuso de Brasília): { idDoCliente: horário em ms }
const monthKey = () => "cd_sent_" + brtNow().toISOString().slice(0, 7);
const EVENT = "cd_sent_change";

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVENT, cb);
  };
}

function read() {
  try {
    return localStorage.getItem(monthKey()) ?? "{}";
  } catch {
    return "{}";
  }
}

function write(value: Record<string, number> | null) {
  try {
    if (value) localStorage.setItem(monthKey(), JSON.stringify(value));
    else localStorage.removeItem(monthKey());
  } catch {}
  window.dispatchEvent(new Event(EVENT));
}

/** marca o cliente como cobrado agora (fora do render: usa o relógio) */
function markSent(sent: Record<string, number>, id: number) {
  write({ ...sent, [id]: Date.now() });
}

function sentLabel(ms: number) {
  if (typeof ms !== "number") return "Enviada";
  const d = new Date(ms);
  const isToday = new Date(ms - 3 * 3600e3).toISOString().slice(0, 10) === brtNow().toISOString().slice(0, 10);
  return `Enviada ${isToday ? "hoje" : d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" })}, ${fmtTime(d)}`;
}

type Paid = { id: number; name: string; amount: number; method: Method };
type Filter = "all" | "pending" | "sent";

export default function ChargeAll({ bills, paid }: { bills: Bill[]; paid: Paid[] }) {
  const raw = useSyncExternalStore(subscribe, read, () => "{}");
  const sent = useMemo<Record<string, number>>(() => {
    try {
      return JSON.parse(raw);
    } catch {
      return {};
    }
  }, [raw]);
  const [filter, setFilter] = useState<Filter>("all");
  const [openId, setOpenId] = useState<number | null>(null);

  const mark = (id: number) => markSent(sent, id);

  const total = bills.reduce((s, b) => s + b.total, 0);
  const next = bills.find((b) => !sent[b.id]);
  const done = bills.filter((b) => sent[b.id]).length;
  const shown = bills.filter((b) => (filter === "all" ? true : filter === "sent" ? !!sent[b.id] : !sent[b.id]));

  if (bills.length === 0 && paid.length === 0)
    return <p className="card p-5 text-center text-sm text-muted">Ninguém devendo. Tudo em dia!</p>;

  const chips: [Filter, string, number][] = [
    ["all", "Todos", bills.length],
    ["pending", "Pendentes", bills.length - done],
    ["sent", "Enviadas", done],
  ];

  return (
    <>
      <div className="card flex flex-col gap-3 rounded-[18px] p-4">
        <div className="flex items-baseline justify-between">
          <span className="num font-display text-[26px] font-bold tracking-[-0.02em]">{brl(total)}</span>
          <span className="num text-[13px] text-muted">
            {done} de {bills.length} enviadas
          </span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-subtle">
          <div
            className="h-full bg-accent transition-[width]"
            style={{ width: `${bills.length ? (done / bills.length) * 100 : 100}%` }}
          />
        </div>
        {next ? (
          <SendBill waUrl={next.waUrl} pix={next.pix} onSent={() => mark(next.id)} className="btn">
            <IconSend strokeWidth={2} />
            Enviar próxima · {shortName(next.name)}
          </SendBill>
        ) : (
          bills.length > 0 && (
            <div className="rounded-[14px] bg-accent-soft py-3.5 text-center text-sm font-semibold text-accent">
              Todas as cobranças enviadas este mês
            </div>
          )
        )}
        <p className="text-xs leading-relaxed text-muted">
          Abre o WhatsApp com os itens e o total. O PIX copia e cola, no valor exato, fica copiado: envie a cobrança e
          depois cole e envie o código.
        </p>
        {done > 0 && (
          <button type="button" className="self-start text-xs text-muted underline" onClick={() => write(null)}>
            Reiniciar marcações de envio
          </button>
        )}
      </div>

      {bills.length > 0 && (
        <div className="flex gap-1.5" role="tablist" aria-label="Filtrar cobranças">
          {chips.map(([k, label, count]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={filter === k}
              onClick={() => setFilter(k)}
              className={`num h-[34px] rounded-full px-3.5 text-[13px] ${
                filter === k ? "bg-ink font-medium text-paper" : "border border-line bg-surface text-ink-2"
              }`}
            >
              {label} {count}
            </button>
          ))}
        </div>
      )}

      <div className="card rows overflow-hidden">
        {shown.map((b) => {
          const at = sent[b.id];
          const expanded = openId === b.id;
          return (
            <div key={b.id}>
              <div className="flex items-center gap-3 py-2.5 pr-3.5 pl-3.5">
                <button
                  type="button"
                  className="min-w-0 flex-1 text-left"
                  aria-expanded={expanded}
                  onClick={() => setOpenId(expanded ? null : b.id)}
                >
                  <span className="block truncate text-[15px] font-medium">{b.name}</span>
                  <span
                    className={`mt-0.5 inline-flex items-center gap-1.5 text-xs ${at ? "text-accent" : "text-warn"}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${at ? "bg-accent" : "bg-warn"}`} />
                    {at ? sentLabel(at) : "Pendente"}
                  </span>
                </button>
                <span className="num text-[15px] font-semibold">{brl(b.total)}</span>
                <SendBill waUrl={b.waUrl} pix={b.pix} onSent={() => mark(b.id)} className="icon-btn">
                  <IconSend size={16} />
                  <span className="sr-only">Enviar cobrança para {b.name}</span>
                </SendBill>
              </div>
              {expanded && (
                <div className="flex flex-col gap-2 bg-paper px-3.5 py-3">
                  <div className="text-xs font-semibold text-muted">
                    1ª mensagem · {b.count} {b.count === 1 ? "item" : "itens"}
                  </div>
                  <pre className="rounded-xl border border-line bg-surface p-3 font-sans text-xs break-all whitespace-pre-wrap">
                    {b.message}
                  </pre>
                  {b.pix && (
                    <>
                      <div className="text-xs font-semibold text-muted">2ª mensagem (copiada ao enviar)</div>
                      <pre className="rounded-xl border border-line bg-surface p-3 text-xs break-all whitespace-pre-wrap">
                        {b.pix}
                      </pre>
                    </>
                  )}
                  <div className="grid grid-cols-2 gap-2">
                    <Link href={`/clientes/${b.id}`} className="btn-ghost">
                      Abrir cliente
                    </Link>
                    <PayButton customerId={b.id} name={b.name} total={b.total} className="btn-ghost w-full" />
                  </div>
                </div>
              )}
            </div>
          );
        })}
        {filter === "all" &&
          paid.map((p) => (
            <Link key={`p${p.id}`} href={`/clientes/${p.id}`} className="flex items-center gap-3 px-3.5 py-3">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-medium">{p.name}</span>
                <span className="mt-0.5 inline-flex items-center gap-1.5 text-xs text-muted">
                  <span className="h-1.5 w-1.5 rounded-full bg-muted" />
                  Paga · {METHODS[p.method].label}
                </span>
              </span>
              <span className="num text-[15px] font-semibold text-muted">{brl(p.amount)}</span>
            </Link>
          ))}
        {shown.length === 0 && filter !== "all" && (
          <p className="p-4 text-center text-sm text-muted">
            {filter === "sent" ? "Nenhuma enviada ainda." : "Nenhuma pendente."}
          </p>
        )}
      </div>
    </>
  );
}
