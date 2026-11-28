"use client";

import { useState } from "react";
import { addExpense } from "@/app/actions";
import { EXPENSE_CATEGORIES, maskCurrency, type ExpenseCategory } from "@/lib/format";
import ActionForm from "./ActionForm";
import Submit from "./Submit";
import { BottomBar } from "./Header";

const dayStr = (offsetDays: number) =>
  new Date(Date.now() - 3 * 3600e3 - offsetDays * 864e5).toISOString().slice(0, 10);

const METHODS_OFFERED = [
  ["PIX", "PIX"],
  ["DINHEIRO", "Dinheiro"],
  ["CARTAO", "Cartão"],
] as const;

/** Tela "Nova despesa": valor grande, descrição, categoria, data (hoje/ontem/outra) e como pagou. */
export default function ExpenseForm() {
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<ExpenseCategory>("INGREDIENTE");
  const [when, setWhen] = useState<"hoje" | "ontem" | "outra">("hoje");
  const [other, setOther] = useState(dayStr(2));
  const [method, setMethod] = useState("PIX");
  const date = when === "hoje" ? dayStr(0) : when === "ontem" ? dayStr(1) : other;

  const seg = (on: boolean) =>
    `h-[38px] rounded-[9px] text-sm ${on ? "bg-white font-semibold shadow-[0_1px_2px_rgba(23,24,26,.08)]" : "font-medium"}`;

  return (
    <ActionForm action={addExpense} className="flex flex-col gap-[18px]">
      <div className="flex flex-col items-center gap-1 py-2">
        <label htmlFor="e-amount" className="text-[13px] text-muted">
          Quanto gastou
        </label>
        <span className="flex items-baseline gap-1.5">
          <span className="font-display text-[22px] font-semibold text-muted">R$</span>
          <input
            id="e-amount"
            name="amount"
            inputMode="decimal"
            placeholder="0,00"
            autoComplete="off"
            value={amount}
            onChange={(e) => setAmount(maskCurrency(e.target.value))}
            style={{ width: `${Math.max(4, amount.length) * 0.62 + 0.2}em` }}
            className="num max-w-[16rem] rounded-lg bg-transparent text-left font-display text-[52px] font-bold tracking-[-0.04em] outline-none placeholder:text-line aria-[invalid=true]:bg-[#fdecea]"
            required
          />
        </span>
      </div>

      <div>
        <label className="label" htmlFor="e-desc">
          Descrição
        </label>
        <input
          id="e-desc"
          name="description"
          className="input"
          placeholder="Ex.: Chocolate 50% · 2 kg"
          autoComplete="off"
          enterKeyHint="done"
          required
        />
      </div>

      <fieldset>
        <legend className="label">Categoria</legend>
        <input type="hidden" name="category" value={category} />
        <div className="flex flex-wrap gap-2">
          {(Object.keys(EXPENSE_CATEGORIES) as ExpenseCategory[]).map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={category === c}
              onClick={() => setCategory(c)}
              className={`h-10 rounded-full border px-3.5 text-sm font-medium ${
                category === c ? "border-ink bg-ink text-white" : "border-line bg-white text-ink-2"
              }`}
            >
              {EXPENSE_CATEGORIES[c].label}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="label">Data</legend>
        <input type="hidden" name="date" value={date} />
        <div className="grid grid-cols-3 rounded-xl bg-segment p-1">
          {(
            [
              ["hoje", "Hoje"],
              ["ontem", "Ontem"],
              ["outra", "Outra"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              aria-pressed={when === k}
              onClick={() => setWhen(k)}
              className={seg(when === k)}
            >
              {label}
            </button>
          ))}
        </div>
        {when === "outra" && (
          <input
            type="date"
            aria-label="Data da despesa"
            className="input mt-2"
            value={other}
            max={dayStr(0)}
            onChange={(e) => setOther(e.target.value)}
          />
        )}
      </fieldset>

      <fieldset>
        <legend className="label">Pagou com</legend>
        <input type="hidden" name="method" value={method} />
        <div className="grid grid-cols-3 gap-2">
          {METHODS_OFFERED.map(([k, label]) => (
            <button
              key={k}
              type="button"
              aria-pressed={method === k}
              onClick={() => setMethod(k)}
              className={`h-11 rounded-xl border-[1.5px] bg-white text-sm ${
                method === k ? "border-ink font-semibold" : "border-line font-medium"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </fieldset>

      <BottomBar>
        <Submit className="btn-dark flex-1">
          <span className="num">Salvar despesa{amount.trim() ? ` · R$ ${amount.trim()}` : ""}</span>
        </Submit>
      </BottomBar>
    </ActionForm>
  );
}
