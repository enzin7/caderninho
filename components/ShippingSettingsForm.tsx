"use client";

import { useState, useTransition } from "react";
import { addDeliveryMethod, saveShippingSettings } from "@/app/actions";
import { OFFLINE_MSG, toast, toastResult } from "@/lib/action";
import { DELIVERY_KINDS, fmtCep, reminderLabel, REMINDER_OPTIONS, type DeliveryKindKey } from "@/lib/shipping";
import ActionForm from "./ActionForm";
import Submit from "./Submit";
import { BottomBar } from "./Header";
import { Switch } from "./ProductToggle";
import { IconPlus } from "./Icons";

type M = { id: number; name: string; kind: DeliveryKindKey; active: boolean };

const kindHint = (m: M) =>
  m.kind === "SHIPPING" ? "Envio com postagem" : m.kind === "PICKUP" ? "Cliente busca" : "Você entrega na cidade";

export default function ShippingSettingsForm(p: {
  methods: M[];
  originCep: string;
  bufferDays: number;
  reminderDays: number[];
  askFullName: boolean;
  askDocument: boolean;
}) {
  const [methods, setMethods] = useState(p.methods);
  const [cep, setCep] = useState(fmtCep(p.originCep));
  const [buffer, setBuffer] = useState(p.bufferDays);
  const [reminders, setReminders] = useState(new Set(p.reminderDays));
  const [askName, setAskName] = useState(p.askFullName);
  const [askDoc, setAskDoc] = useState(p.askDocument);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [newKind, setNewKind] = useState<DeliveryKindKey>("SHIPPING");
  const [saving, start] = useTransition();

  const toggleReminder = (d: number) =>
    setReminders((r) => {
      const n = new Set(r);
      if (n.has(d)) n.delete(d);
      else n.add(d);
      return n;
    });

  function add() {
    const fd = new FormData();
    fd.set("name", newName);
    fd.set("kind", newKind);
    start(async () => {
      try {
        const r = await addDeliveryMethod(fd);
        toastResult(r);
        if (r.ok && r.data) {
          setMethods((m) => [...m, r.data as M]);
          setNewName("");
          setAdding(false);
        }
      } catch {
        toast(OFFLINE_MSG, "error");
      }
    });
  }

  return (
    <ActionForm action={saveShippingSettings} className="flex flex-col gap-3.5">
      <input type="hidden" name="methods" value={methods.map((m) => `${m.id}:${m.active ? 1 : 0}`).join(",")} />
      <input type="hidden" name="reminders" value={[...reminders].join(",")} />
      <input type="hidden" name="bufferDays" value={buffer} />
      <input type="hidden" name="askFullName" value={askName ? "on" : ""} />
      <input type="hidden" name="askDocument" value={askDoc ? "on" : ""} />

      <h2 className="section-title -mb-2 mt-1">Formas de entrega</h2>
      <div className="card rows overflow-hidden">
        {methods.map((m) => (
          <div key={m.id} className="flex min-h-14 items-center gap-3 px-3.5">
            <span className="flex-1">
              <span className="block text-[15px]">{m.name}</span>
              <span className="block text-xs text-muted">{kindHint(m)}</span>
            </span>
            <Switch
              size="md"
              on={m.active}
              label={m.name}
              onClick={() => setMethods((all) => all.map((x) => (x.id === m.id ? { ...x, active: !x.active } : x)))}
            />
          </div>
        ))}
        {adding ? (
          <div className="flex flex-col gap-2.5 p-3.5">
            <input
              className="input"
              placeholder="Ex.: Jadlog"
              aria-label="Nome da forma de entrega"
              value={newName}
              autoFocus
              onChange={(e) => setNewName(e.target.value)}
            />
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-segment p-1" role="radiogroup" aria-label="Tipo">
              {(Object.keys(DELIVERY_KINDS) as DeliveryKindKey[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={newKind === k}
                  onClick={() => setNewKind(k)}
                  className={`h-9 rounded-[9px] text-[13px] ${
                    newKind === k
                      ? "bg-surface font-semibold shadow-[0_1px_2px_rgba(23,24,26,.08)]"
                      : "font-medium text-ink-2"
                  }`}
                >
                  {DELIVERY_KINDS[k].label}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <button type="button" className="btn-ghost flex-1" onClick={() => setAdding(false)}>
                Cancelar
              </button>
              <button
                type="button"
                className="btn h-11 flex-1"
                disabled={saving || newName.trim().length < 2}
                onClick={add}
              >
                {saving ? "..." : "Adicionar"}
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="flex min-h-12 w-full items-center gap-2 px-3.5 text-[15px] font-semibold text-accent"
          >
            <IconPlus size={16} />
            Nova forma de entrega
          </button>
        )}
      </div>

      <h2 className="section-title -mb-2 mt-1">Prazos</h2>
      <div className="card flex flex-col gap-3.5 p-3.5">
        <div>
          <label className="label" htmlFor="origin-cep">
            CEP de origem
          </label>
          <input
            id="origin-cep"
            name="originCep"
            className="input num"
            inputMode="numeric"
            placeholder="38400-000"
            value={cep}
            onChange={(e) => setCep(fmtCep(e.target.value))}
          />
        </div>
        <div className="flex items-center gap-3">
          <span className="flex-1">
            <span className="block text-[15px]">Folga padrão</span>
            <span className="block text-xs text-muted">Dias a mais pra atraso do frete</span>
          </span>
          <Stepper value={buffer} onChange={setBuffer} min={0} max={30} label="folga" />
        </div>
      </div>

      <h2 className="section-title -mb-2 mt-1">Lembretes antes da postagem</h2>
      <div className="card flex flex-col gap-2.5 p-3.5">
        <div className="flex flex-wrap gap-2">
          {REMINDER_OPTIONS.map((d) => {
            const on = reminders.has(d);
            return (
              <button
                key={d}
                type="button"
                aria-pressed={on}
                onClick={() => toggleReminder(d)}
                className={`num h-10 rounded-full border px-3.5 text-sm font-medium ${
                  on ? "border-ink bg-ink text-paper" : "border-line bg-surface text-ink-2"
                }`}
              >
                {reminderLabel(d)}
              </button>
            );
          })}
        </div>
        <span className="text-xs text-muted">Vão junto no botão &quot;Adicionar à agenda&quot; de cada pedido.</span>
      </div>

      <h2 className="section-title -mb-2 mt-1">Dados do cliente em envios</h2>
      <div className="card rows overflow-hidden">
        <div className="flex min-h-[52px] items-center gap-3 px-3.5">
          <span className="flex-1 text-[15px]">Endereço com CEP</span>
          <span className="text-xs text-muted">sempre</span>
        </div>
        <div className="flex min-h-[52px] items-center gap-3 px-3.5">
          <span className="flex-1 text-[15px]">Nome completo</span>
          <Switch size="md" on={askName} onClick={() => setAskName(!askName)} label="Pedir nome completo" />
        </div>
        <div className="flex min-h-[52px] items-center gap-3 px-3.5">
          <span className="flex-1 text-[15px]">CPF ou CNPJ</span>
          <Switch size="md" on={askDoc} onClick={() => setAskDoc(!askDoc)} label="Pedir CPF ou CNPJ" />
        </div>
      </div>

      <BottomBar>
        <Submit className="btn flex-1">Salvar</Submit>
      </BottomBar>
    </ActionForm>
  );
}

/** − valor + (dias) */
export function Stepper({
  value,
  onChange,
  min = 0,
  max = 99,
  label,
}: {
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
  label: string;
}) {
  return (
    <div className="flex shrink-0 items-center rounded-xl border border-line">
      <button
        type="button"
        aria-label={`Diminuir ${label}`}
        onClick={() => onChange(Math.max(min, value - 1))}
        className="flex h-11 w-11 items-center justify-center text-xl"
      >
        −
      </button>
      <span className="num min-w-14 text-center text-[15px] font-semibold">
        {value} {value === 1 ? "dia" : "dias"}
      </span>
      <button
        type="button"
        aria-label={`Aumentar ${label}`}
        onClick={() => onChange(Math.min(max, value + 1))}
        className="flex h-11 w-11 items-center justify-center text-xl"
      >
        +
      </button>
    </div>
  );
}
