"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addShippedSale } from "@/app/actions";
import { brl, maskCurrency, parsePrice, waLink } from "@/lib/format";
import { OFFLINE_MSG, toast, toastResult } from "@/lib/action";
import {
  addressLines,
  fmtCep,
  isWeekend,
  maskDocument,
  onlyDigits,
  postDay,
  reminderLabel,
  shortDay,
  todayDay,
  type DeliveryKindKey,
} from "@/lib/shipping";
import { BottomBar } from "./Header";
import SendBill from "./SendBill";
import { Stepper } from "./ShippingSettingsForm";
import { IconCalendar, IconSend } from "./Icons";

type Customer = {
  id: number;
  name: string;
  fullName: string;
  document: string;
  cep: string;
  street: string;
  number: string;
  district: string;
  city: string;
  uf: string;
};
type Item = { productId: number; quantity: number; name: string; price: number };
type Method = { id: number; name: string; kind: DeliveryKindKey };
type Done = { shipmentId: number; message: string; pix: string; phone: string };

const fmtDoc = (v: string) => {
  const d = onlyDigits(v).slice(0, 14);
  if (d.length <= 11)
    return d
      .replace(/(\d{3})(\d)/, "$1.$2")
      .replace(/(\d{3})(\d)/, "$1.$2")
      .replace(/(\d{3})(\d{1,2})$/, "$1-$2");
  return d
    .replace(/(\d{2})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1/$2")
    .replace(/(\d{4})(\d{1,2})$/, "$1-$2");
};

/** Novo pedido com entrega (design "Novo pedido com envio"). */
export default function ShippedOrderForm({
  customer,
  items,
  methods,
  settings,
}: {
  customer: Customer;
  items: Item[];
  methods: Method[];
  settings: { bufferDays: number; reminderDays: number[]; askFullName: boolean; askDocument: boolean };
}) {
  const router = useRouter();
  const [methodId, setMethodId] = useState((methods.find((m) => m.kind === "SHIPPING") ?? methods[0]).id);
  const method = methods.find((m) => m.id === methodId)!;
  const ship = method.kind === "SHIPPING";

  const [addr, setAddr] = useState({
    recipient: customer.fullName,
    document: fmtDoc(customer.document),
    cep: fmtCep(customer.cep),
    street: customer.street,
    number: customer.number,
    district: customer.district,
    city: customer.city,
    uf: customer.uf,
  });
  const set = (k: keyof typeof addr, v: string) => setAddr((a) => ({ ...a, [k]: v }));
  const [editing, setEditing] = useState(!customer.street);
  const [cepState, setCepState] = useState<"" | "loading" | "notfound">("");

  const [due, setDue] = useState("");
  const [shippingDays, setShippingDays] = useState(5);
  const [bufferDays, setBufferDays] = useState(settings.bufferDays);
  const [fee, setFee] = useState("");
  const [pending, start] = useTransition();
  const [done, setDone] = useState<Done | null>(null);

  // CEP completo -> busca o endereço no ViaCEP (preenche rua, bairro, cidade e UF)
  async function lookupCep(cep: string) {
    const d = onlyDigits(cep);
    if (d.length !== 8) return setCepState("");
    setCepState("loading");
    try {
      const j: { erro?: boolean; logradouro?: string; bairro?: string; localidade?: string; uf?: string } = await (
        await fetch(`https://viacep.com.br/ws/${d}/json/`)
      ).json();
      if (j.erro) return setCepState("notfound");
      setCepState("");
      setAddr((a) => ({
        ...a,
        street: j.logradouro || a.street,
        district: j.bairro || a.district,
        city: j.localidade || a.city,
        uf: j.uf || a.uf,
      }));
    } catch {
      setCepState("notfound");
    }
  }

  const itemsTotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
  const feeCents = parsePrice(fee);
  const total = itemsTotal + feeCents;

  const post = ship && due ? postDay(due, shippingDays, bufferDays) : "";
  const late = !!post && post < todayDay();
  const weekend = !!post && isWeekend(post);
  const reminders = [...settings.reminderDays]
    .sort((a, b) => b - a)
    .map(reminderLabel)
    .join(", ");

  function save(confirm: boolean) {
    start(async () => {
      try {
        const r = await addShippedSale({
          customerId: customer.id,
          items: items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
          methodId,
          dueDay: due,
          shippingDays,
          bufferDays,
          postDay: post,
          fee,
          address: addr,
        });
        toastResult(r);
        if (!r.ok) return;
        if (confirm) setDone(r.data as Done);
        else router.push(`/clientes/${customer.id}`);
      } catch {
        toast(OFFLINE_MSG, "error");
      }
    });
  }

  const lines = addressLines({ ...addr, cep: "" });

  return (
    <>
      <div className="card flex flex-col gap-2 p-3.5">
        <div className="flex items-baseline justify-between">
          <span className="text-base font-semibold">{customer.name}</span>
          <Link href="/" className="text-[13px] font-semibold text-accent">
            Trocar
          </Link>
        </div>
        {items.map((i) => (
          <div key={i.productId} className="flex justify-between gap-3 text-sm text-ink-2">
            <span className="num min-w-0 truncate">
              {i.quantity}x {i.name}
            </span>
            <span className="num shrink-0">{brl(i.price * i.quantity)}</span>
          </div>
        ))}
        <Link href={`/clientes/${customer.id}`} className="text-[13px] font-semibold text-accent">
          + Adicionar item
        </Link>
      </div>

      <h2 className="section-title -mb-2 mt-1">Entrega</h2>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Forma de entrega">
        {methods.map((m) => (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={m.id === methodId}
            onClick={() => setMethodId(m.id)}
            className={`h-11 rounded-xl border-[1.5px] bg-surface px-4 text-sm ${
              m.id === methodId ? "border-ink font-semibold" : "border-line font-medium"
            }`}
          >
            {m.name}
          </button>
        ))}
      </div>

      {ship && (
        <div className="card flex flex-col gap-2.5 p-3.5">
          <div className="flex items-baseline justify-between">
            <span className="text-[13px] font-semibold text-ink-2">Endereço de entrega</span>
            <button
              type="button"
              onClick={() => setEditing(!editing)}
              className="text-[13px] font-semibold text-accent"
            >
              {editing ? "Pronto" : "Editar"}
            </button>
          </div>
          <div className="flex gap-2">
            <span className="flex w-[120px] flex-col gap-1">
              <label htmlFor="s-cep" className="text-xs text-muted">
                CEP
              </label>
              <input
                id="s-cep"
                name="cep"
                inputMode="numeric"
                autoComplete="postal-code"
                value={addr.cep}
                onChange={(e) => {
                  const c = fmtCep(e.target.value);
                  set("cep", c);
                  lookupCep(c);
                }}
                className="input num h-11 rounded-[10px] px-3 text-[15px]"
              />
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <label htmlFor="s-number" className="text-xs text-muted">
                Número / compl.
              </label>
              <input
                id="s-number"
                name="number"
                value={addr.number}
                onChange={(e) => set("number", e.target.value)}
                className="input h-11 rounded-[10px] px-3 text-[15px]"
              />
            </span>
          </div>
          {cepState === "loading" && <span className="text-xs text-muted">Buscando endereço…</span>}
          {cepState === "notfound" && (
            <span className="text-xs text-warn">CEP não encontrado. Preencha o endereço abaixo.</span>
          )}
          {editing || cepState === "notfound" ? (
            <div className="grid grid-cols-[1fr_72px] gap-2">
              <input
                aria-label="Rua"
                placeholder="Rua"
                value={addr.street}
                onChange={(e) => set("street", e.target.value)}
                className="input col-span-2 h-11 rounded-[10px] px-3 text-[15px]"
              />
              <input
                aria-label="Bairro"
                placeholder="Bairro"
                value={addr.district}
                onChange={(e) => set("district", e.target.value)}
                className="input col-span-2 h-11 rounded-[10px] px-3 text-[15px]"
              />
              <input
                aria-label="Cidade"
                placeholder="Cidade"
                value={addr.city}
                onChange={(e) => set("city", e.target.value)}
                className="input h-11 rounded-[10px] px-3 text-[15px]"
              />
              <input
                aria-label="UF"
                placeholder="UF"
                maxLength={2}
                value={addr.uf}
                onChange={(e) => set("uf", e.target.value.toUpperCase())}
                className="input h-11 rounded-[10px] px-3 text-[15px] uppercase"
              />
            </div>
          ) : (
            lines.length > 0 && (
              <span className="text-sm leading-[1.45] text-ink-2">
                {lines.slice(0, 2).join(" · ")}
                {lines[2] && (
                  <>
                    <br />
                    {lines[2]}
                  </>
                )}
              </span>
            )
          )}
          {(settings.askFullName || settings.askDocument) &&
            (editing || !addr.recipient || (settings.askDocument && !addr.document) ? (
              <div className="flex flex-col gap-2">
                {settings.askFullName && (
                  <input
                    aria-label="Nome completo de quem recebe"
                    placeholder="Nome completo de quem recebe"
                    autoComplete="name"
                    value={addr.recipient}
                    onChange={(e) => set("recipient", e.target.value)}
                    className="input h-11 rounded-[10px] px-3 text-[15px]"
                  />
                )}
                {settings.askDocument && (
                  <input
                    aria-label="CPF ou CNPJ"
                    placeholder="CPF ou CNPJ"
                    inputMode="numeric"
                    value={addr.document}
                    onChange={(e) => set("document", fmtDoc(e.target.value))}
                    className="input num h-11 rounded-[10px] px-3 text-[15px]"
                  />
                )}
              </div>
            ) : (
              <span className="num text-xs text-muted">
                {[addr.recipient, addr.document && `CPF ${maskDocument(addr.document)}`].filter(Boolean).join(" · ")}
              </span>
            ))}
        </div>
      )}

      <h2 className="section-title -mb-2 mt-1">Datas</h2>
      <div className="card rows overflow-hidden">
        <label className="flex items-center gap-3 px-3.5 py-3">
          <span className="flex-1">
            <span className="block text-[15px]">Data da entrega/evento</span>
            <span className="block text-xs text-muted">Quando o cliente precisa receber</span>
          </span>
          <span className="num relative flex h-10 items-center gap-1.5 rounded-[10px] border border-line px-3 text-[15px] font-semibold">
            {due ? shortDay(due) : <span className="font-medium text-muted">escolher</span>}
            <IconCalendar size={15} className="text-muted" />
            <input
              type="date"
              name="dueDay"
              aria-label="Data da entrega ou do evento"
              value={due}
              min={todayDay()}
              onChange={(e) => setDue(e.target.value)}
              className="absolute inset-0 opacity-0"
            />
          </span>
        </label>
        {ship && (
          <>
            <div className="flex items-center gap-3 px-3.5 py-2.5">
              <span className="flex-1">
                <span className="block text-[15px]">Prazo do frete</span>
                <span className="block text-xs text-muted">Do site da transportadora</span>
              </span>
              <Stepper value={shippingDays} onChange={setShippingDays} min={1} max={60} label="prazo do frete" />
            </div>
            <div className="flex items-center gap-3 px-3.5 py-2.5">
              <span className="flex-1">
                <span className="block text-[15px]">Folga</span>
                <span className="block text-xs text-muted">Pra atraso do frete</span>
              </span>
              <Stepper value={bufferDays} onChange={setBufferDays} min={0} max={30} label="folga" />
            </div>
            <div
              className={`flex flex-col gap-1 p-3.5 ${late || weekend ? "bg-warn-soft" : "bg-accent-soft"}`}
              aria-live="polite"
            >
              <span
                className={`text-xs font-semibold tracking-[.04em] uppercase ${late || weekend ? "text-warn" : "text-accent"}`}
              >
                Postar até
              </span>
              <span className="num font-display text-[26px] font-bold tracking-[-0.02em]">
                {post ? shortDay(post) : "—"}
              </span>
              <span className="text-xs text-ink-2">
                {!post
                  ? "Escolha a data de entrega para calcular."
                  : late
                    ? "Essa data já passou: diminua a folga ou combine outra entrega."
                    : weekend
                      ? "Cai no fim de semana. Poste na sexta antes."
                      : `Lembretes: ${reminders || "nenhum"}`}
              </span>
            </div>
          </>
        )}
      </div>

      <div className="card flex flex-col gap-2 p-3.5">
        <div className="flex justify-between text-sm text-ink-2">
          <span>Itens</span>
          <span className="num">{brl(itemsTotal)}</span>
        </div>
        {method.kind !== "PICKUP" && (
          <label className="flex items-center justify-between gap-3 text-sm text-ink-2">
            <span>Frete</span>
            <span className="flex items-center gap-1">
              <span className="text-muted">R$</span>
              <input
                inputMode="decimal"
                placeholder="0,00"
                aria-label="Valor do frete"
                value={fee}
                onChange={(e) => setFee(maskCurrency(e.target.value))}
                className="num w-20 rounded-lg border border-line bg-surface px-2 py-1 text-right outline-none focus:border-ink"
              />
            </span>
          </label>
        )}
        <div className="flex justify-between border-t border-line-2 pt-2 text-base font-bold">
          <span>Total</span>
          <span className="num">{brl(total)}</span>
        </div>
      </div>

      <div className="h-6" aria-hidden="true" />

      <BottomBar>
        <button
          type="button"
          className="btn-ghost h-13 flex-1 rounded-[14px] border-line text-[15px]"
          disabled={pending}
          onClick={() => save(false)}
        >
          Salvar
        </button>
        <button type="button" className="btn flex-[1.4]" disabled={pending} onClick={() => save(true)}>
          {pending ? "..." : "Enviar confirmação"}
        </button>
      </BottomBar>

      {done && (
        <div className="fixed inset-0 z-30 flex items-end bg-black/40">
          <div
            role="dialog"
            aria-label="Pedido salvo"
            className="mx-auto flex w-full max-w-lg flex-col gap-3 rounded-t-3xl bg-surface p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
          >
            <div className="text-center">
              <div className="text-sm text-muted">Pedido salvo</div>
              <div className="num font-display text-[28px] font-bold">{brl(total)}</div>
            </div>
            <SendBill waUrl={waLink(done.phone, done.message)} pix={done.pix} className="btn">
              <IconSend strokeWidth={2} />
              Enviar confirmação no WhatsApp
            </SendBill>
            <a href={`/envios/${done.shipmentId}/agenda`} className="btn-ghost h-12">
              <IconCalendar />
              Adicionar à agenda
            </a>
            <Link href={`/clientes/${customer.id}`} className="py-2 text-center text-sm text-muted">
              Voltar ao cliente
            </Link>
          </div>
        </div>
      )}
    </>
  );
}
