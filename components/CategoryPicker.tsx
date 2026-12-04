"use client";

import { useState, useTransition } from "react";
import { addCustomCategory, deleteCustomCategory } from "@/app/actions";
import { EXPENSE_CATEGORIES, CUSTOMER_TYPES, type ExpenseCategory, type CustomerType } from "@/lib/format";
import { OFFLINE_MSG, toast, toastResult } from "@/lib/action";
import { IconCheck, IconChevron, IconPlus, IconTrash } from "./Icons";

type CustomCat = { id: number; name: string; color: string };
export type CategoryKind = "EXPENSE" | "CUSTOMER_TYPE";

function getSystemOptions(kind: CategoryKind) {
  if (kind === "EXPENSE") return Object.entries(EXPENSE_CATEGORIES).map(([key, v]) => ({ key, label: v.label }));
  return Object.entries(CUSTOMER_TYPES).map(([key, v]) => ({ key, label: v.label }));
}

function resolveLabel(value: string, kind: CategoryKind, customs: CustomCat[]): string | null {
  if (!value) return null;
  if (kind === "EXPENSE") {
    const sys = EXPENSE_CATEGORIES[value as ExpenseCategory];
    if (sys) return sys.label;
  } else {
    const sys = CUSTOMER_TYPES[value as CustomerType];
    if (sys) return sys.label;
  }
  const id = value.startsWith("c:") ? Number(value.slice(2)) : NaN;
  return customs.find((c) => c.id === id)?.name ?? null;
}

export default function CategoryPicker({
  kind,
  fieldName,
  label,
  defaultValue = "",
  initialCustoms,
  variant = "select",
}: {
  kind: CategoryKind;
  fieldName: string;
  label: string;
  defaultValue?: string;
  initialCustoms: CustomCat[];
  /** "chips": opções lado a lado (Nova despesa); "select": campo que abre a lista */
  variant?: "select" | "chips";
}) {
  const [selected, setSelected] = useState(defaultValue);
  const [customs, setCustoms] = useState(initialCustoms);
  const [open, setOpen] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState("");
  const [saving, startSave] = useTransition();
  const [deleting, startDelete] = useTransition();

  const systemOpts = getSystemOptions(kind);
  const selectedLabel = resolveLabel(selected, kind, customs);

  function pick(value: string) {
    setSelected(value);
    setOpen(false);
    setShowAdd(false);
  }

  function saveNew() {
    const name = newName.trim();
    if (!name) return;
    const fd = new FormData();
    fd.set("name", name);
    fd.set("kind", kind);
    startSave(async () => {
      let r;
      try {
        r = await addCustomCategory(fd);
      } catch {
        toast(OFFLINE_MSG, "error");
        return;
      }
      toastResult(r);
      if (r.ok && r.data) {
        const { id, name: n, color } = r.data as { id: number; name: string; color: string };
        setCustoms((prev) => [...prev, { id, name: n, color }]);
        setNewName("");
        setShowAdd(false);
        pick(`c:${id}`);
      }
    });
  }

  function remove(id: number) {
    const fd = new FormData();
    fd.set("id", String(id));
    startDelete(async () => {
      let r;
      try {
        r = await deleteCustomCategory(fd);
      } catch {
        toast(OFFLINE_MSG, "error");
        return;
      }
      toastResult(r);
      if (r.ok) {
        setCustoms((prev) => prev.filter((c) => c.id !== id));
        if (selected === `c:${id}`) setSelected("");
      }
    });
  }

  return (
    <>
      <input type="hidden" name={fieldName} value={selected} />
      {variant === "chips" ? (
        <fieldset>
          <legend className="label">{label}</legend>
          <div className="flex flex-wrap gap-2">
            {[...systemOpts, ...customs.map((c) => ({ key: `c:${c.id}`, label: c.name }))].map((o) => (
              <button
                key={o.key}
                type="button"
                aria-pressed={selected === o.key}
                onClick={() => setSelected(o.key)}
                className={`h-10 rounded-full border px-3.5 text-sm font-medium ${
                  selected === o.key ? "border-ink bg-ink text-paper" : "border-line bg-surface text-ink-2"
                }`}
              >
                {o.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setOpen(true);
                setShowAdd(true);
              }}
              aria-label={`Gerenciar ${label.toLowerCase()}s`}
              className="flex h-10 items-center gap-1 rounded-full border border-dashed border-line px-3 text-sm font-medium text-muted"
            >
              <IconPlus size={14} />
              Nova
            </button>
          </div>
        </fieldset>
      ) : (
        <div>
          <span className="label">{label}</span>
          <button
            type="button"
            onClick={() => {
              setOpen(true);
              setShowAdd(false);
            }}
            className="input flex items-center justify-between text-left"
            aria-haspopup="listbox"
            aria-expanded={open}
          >
            <span className={selectedLabel ? "" : "text-muted"}>
              {selectedLabel ?? `Selecionar ${label.toLowerCase()}`}
            </span>
            <IconChevron size={15} className="shrink-0 rotate-90 text-muted" />
          </button>
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-30 flex items-end bg-black/40" onClick={() => setOpen(false)}>
          <div
            role="dialog"
            aria-label={`Escolher ${label}`}
            className="mx-auto w-full max-w-lg rounded-t-3xl bg-surface"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4">
              <span className="text-[15px] font-semibold">{label}</span>
              <button type="button" onClick={() => setOpen(false)} className="text-sm font-medium text-muted">
                Pronto
              </button>
            </div>

            <ul className="max-h-[50vh] overflow-y-auto border-t border-line-2" role="listbox">
              {systemOpts.map((opt) => (
                <li key={opt.key} role="option" aria-selected={selected === opt.key}>
                  <button
                    type="button"
                    onClick={() => pick(opt.key)}
                    className="flex w-full items-center gap-3 px-5 py-3 text-left text-[15px] active:bg-paper"
                  >
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center">
                      {selected === opt.key && <IconCheck size={16} className="text-accent" />}
                    </span>
                    {opt.label}
                  </button>
                </li>
              ))}

              {customs.length > 0 && (
                <li className="px-5 pb-1 pt-3 text-xs font-semibold uppercase tracking-wide text-muted">
                  Personalizadas
                </li>
              )}
              {customs.map((c) => (
                <li key={c.id} role="option" aria-selected={selected === `c:${c.id}`}>
                  <div className="flex items-center pr-2">
                    <button
                      type="button"
                      onClick={() => pick(`c:${c.id}`)}
                      className="flex flex-1 items-center gap-3 px-5 py-3 text-left text-[15px] active:bg-paper"
                    >
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center">
                        {selected === `c:${c.id}` && <IconCheck size={16} className="text-accent" />}
                      </span>
                      {c.name}
                    </button>
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={() => remove(c.id)}
                      className="flex h-10 w-10 items-center justify-center rounded-xl text-muted active:bg-paper disabled:opacity-40"
                      aria-label={`Excluir ${c.name}`}
                    >
                      <IconTrash size={15} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>

            <div className="border-t border-line-2 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
              {showAdd ? (
                <div className="flex flex-col gap-2">
                  <input
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && saveNew()}
                    placeholder={`Nome da ${label.toLowerCase()}`}
                    className="input"
                    autoFocus
                    autoComplete="off"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowAdd(false);
                        setNewName("");
                      }}
                      className="btn-ghost h-11 flex-1"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      disabled={!newName.trim() || saving}
                      onClick={saveNew}
                      className="btn h-11 flex-1 disabled:opacity-50"
                    >
                      {saving ? "Salvando..." : "Adicionar"}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowAdd(true)}
                  className="flex items-center gap-2 text-sm font-medium text-accent"
                >
                  <IconPlus size={16} />
                  Adicionar nova {label.toLowerCase()}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
