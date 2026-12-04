"use client";

import { useState, useTransition } from "react";
import ActionForm from "@/components/ActionForm";
import Submit from "@/components/Submit";
import { IconPlus, IconX } from "@/components/Icons";
import { type ActionResult, toast, toastResult } from "@/lib/action";
import { OFFLINE_MSG } from "@/lib/action";

type DeliveryMethod = { id: number; name: string; type: string; active: boolean };
type Settings = {
  shippingEnabled: boolean;
  originCep: string;
  bufferDays: number;
  shippingTemplate: string;
};

type Props = {
  settings: Settings;
  deliveryMethods: DeliveryMethod[];
  saveShippingAction: (fd: FormData) => Promise<ActionResult>;
  createMethodAction: (fd: FormData) => Promise<ActionResult>;
  updateMethodAction: (fd: FormData) => Promise<ActionResult>;
  deleteMethodAction: (fd: FormData) => Promise<ActionResult>;
  hideToggle?: boolean;
};

const TYPE_LABELS: Record<string, string> = {
  PICKUP: "Retirada",
  LOCAL: "Entrega local",
  SHIPPING: "Envio",
};

export default function ShippingConfig({
  settings,
  deliveryMethods: initial,
  saveShippingAction,
  createMethodAction,
  updateMethodAction,
  deleteMethodAction,
  hideToggle = false,
}: Props) {
  const [enabled, setEnabled] = useState(hideToggle ? true : settings.shippingEnabled);
  const [methods, setMethods] = useState(initial);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [newType, setNewType] = useState("SHIPPING");
  const [pending, start] = useTransition();

  async function toggleEnabled() {
    const next = !enabled;
    setEnabled(next);
    // salva apenas o toggle sem enviar o formulário inteiro
    const fd = new FormData();
    fd.set("shippingEnabled", next ? "on" : "off");
    fd.set("originCep", settings.originCep);
    fd.set("bufferDays", String(settings.bufferDays));
    fd.set("shippingTemplate", settings.shippingTemplate);
    start(async () => {
      try {
        const r = await saveShippingAction(fd);
        toastResult(r);
        if (!r.ok) setEnabled(!next);
      } catch {
        toast(OFFLINE_MSG, "error");
        setEnabled(!next);
      }
    });
  }

  async function addMethod() {
    if (newName.trim().length < 2) {
      toast("Nome curto demais.", "error");
      return;
    }
    start(async () => {
      const fd = new FormData();
      fd.set("name", newName.trim());
      fd.set("type", newType);
      let r: ActionResult;
      try {
        r = await createMethodAction(fd);
      } catch {
        toast(OFFLINE_MSG, "error");
        return;
      }
      toastResult(r);
      if (r.ok && r.data) {
        setMethods((m) => [...m, r.data as DeliveryMethod]);
        setNewName("");
        setAdding(false);
      }
    });
  }

  async function toggleMethod(id: number, active: boolean, name: string, type: string) {
    start(async () => {
      const fd = new FormData();
      fd.set("id", String(id));
      fd.set("name", name);
      fd.set("active", active ? "on" : "off");
      fd.set("type", type);
      let r: ActionResult;
      try {
        r = await updateMethodAction(fd);
      } catch {
        toast(OFFLINE_MSG, "error");
        return;
      }
      toastResult(r);
      if (r.ok) setMethods((ms) => ms.map((m) => (m.id === id ? { ...m, active } : m)));
    });
  }

  async function delMethod(id: number) {
    start(async () => {
      const fd = new FormData();
      fd.set("id", String(id));
      let r: ActionResult;
      try {
        r = await deleteMethodAction(fd);
      } catch {
        toast(OFFLINE_MSG, "error");
        return;
      }
      toastResult(r);
      if (r.ok) setMethods((ms) => ms.filter((m) => m.id !== id));
    });
  }

  return (
    <div className="flex flex-col gap-3.5">
      {!hideToggle && (
        <div className="card overflow-hidden">
          <div className="flex min-h-12 items-center gap-3 px-3.5">
            <span className="flex-1 text-[15px]">Faço envios</span>
            <button
              type="button"
              role="switch"
              aria-checked={enabled}
              disabled={pending}
              onClick={toggleEnabled}
              className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${enabled ? "bg-accent" : "bg-muted/50"}`}
            >
              <span
                className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-transform ${enabled ? "translate-x-6" : "translate-x-1"}`}
              />
            </button>
          </div>
        </div>
      )}

      {enabled && (
        <>
          <h2 className="section-title -mb-2">Formas de entrega</h2>
          <div className="card overflow-hidden">
            {methods.map((m, i) => (
              <div
                key={m.id}
                className={`flex min-h-12 items-center gap-2.5 px-3.5 ${i < methods.length - 1 ? "border-b border-line-2" : ""}`}
              >
                <button
                  type="button"
                  role="switch"
                  aria-checked={m.active}
                  disabled={pending}
                  onClick={() => toggleMethod(m.id, !m.active, m.name, m.type)}
                  className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${m.active ? "bg-accent" : "bg-muted/50"}`}
                >
                  <span
                    className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${m.active ? "translate-x-[1.125rem]" : "translate-x-0.5"}`}
                  />
                </button>
                <span className="min-w-0 flex-1 text-[15px]">
                  {m.name}
                  <span className="ml-2 text-xs text-muted">{TYPE_LABELS[m.type]}</span>
                </span>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => delMethod(m.id)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-faint hover:text-danger"
                >
                  <IconX size={15} />
                </button>
              </div>
            ))}
            {adding ? (
              <div className="border-t border-line-2 p-3 flex flex-col gap-2">
                <input
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Nome da forma de entrega"
                  className="input h-10 text-sm"
                  autoFocus
                />
                <select value={newType} onChange={(e) => setNewType(e.target.value)} className="input h-10 text-sm">
                  <option value="PICKUP">Retirada</option>
                  <option value="LOCAL">Entrega local</option>
                  <option value="SHIPPING">Envio (Correios, transportadora…)</option>
                </select>
                <div className="flex gap-2">
                  <button type="button" onClick={addMethod} disabled={pending} className="btn flex-1 h-10 text-sm">
                    Adicionar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAdding(false);
                      setNewName("");
                    }}
                    className="btn-ghost h-10 px-3 text-sm"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAdding(true)}
                className={`flex min-h-12 w-full items-center gap-2 px-3.5 text-sm font-medium text-accent ${methods.length > 0 ? "border-t border-line-2" : ""}`}
              >
                <IconPlus size={16} />
                Nova forma de entrega
              </button>
            )}
          </div>

          <ActionForm action={saveShippingAction} className="flex flex-col gap-3.5">
            <input type="hidden" name="shippingEnabled" value="on" />
            <div className="card overflow-hidden">
              <label className="flex min-h-12 items-center gap-2.5 border-b border-line-2 px-3.5">
                <span className="w-28 shrink-0 text-[15px]">CEP de origem</span>
                <input
                  name="originCep"
                  defaultValue={settings.originCep}
                  placeholder="Ex.: 38400-000"
                  inputMode="numeric"
                  className="min-w-0 flex-1 bg-transparent py-3 text-right text-sm text-ink-2 outline-none placeholder:text-faint"
                />
              </label>
              <label className="flex min-h-12 items-center gap-2.5 px-3.5">
                <span className="w-28 shrink-0 text-[15px]">Folga padrão</span>
                <input
                  name="bufferDays"
                  defaultValue={settings.bufferDays}
                  type="number"
                  min={0}
                  max={30}
                  className="min-w-0 flex-1 bg-transparent py-3 text-right text-sm text-ink-2 outline-none"
                />
                <span className="text-sm text-muted">dias</span>
              </label>
            </div>

            <h2 className="section-title -mb-2">Mensagem de confirmação do pedido</h2>
            <div className="card overflow-hidden p-3.5">
              <p className="mb-2 text-xs text-muted">
                Variáveis: {"{nome} {itens} {frete} {total} {pix} {data_entrega} {data_postagem} {endereco}"}
              </p>
              <textarea
                name="shippingTemplate"
                defaultValue={settings.shippingTemplate}
                rows={8}
                className="input h-auto text-sm"
              />
            </div>

            <Submit className="btn">Salvar configurações de envio</Submit>
          </ActionForm>
        </>
      )}
    </div>
  );
}
