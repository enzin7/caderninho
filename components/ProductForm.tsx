"use client";

import { useState } from "react";
import { deleteProduct, saveProduct } from "@/app/actions";
import { brl, margin, maskCurrency, parsePrice, priceInput } from "@/lib/format";
import ActionForm from "./ActionForm";
import Submit from "./Submit";
import { BottomBar } from "./Header";
import { IconTrash } from "./Icons";
import { Switch } from "./ProductToggle";

type P = { id: number; name: string; price: number; cost: number | null; active: boolean };

/** Cadastro/edição de produto, com a margem calculada enquanto digita. */
export default function ProductForm({ product }: { product?: P }) {
  const [price, setPrice] = useState(priceInput(product?.price));
  const [cost, setCost] = useState(priceInput(product?.cost));
  const [pct, setPct] = useState("");
  const [active, setActive] = useState(product?.active ?? true);
  const m = margin(parsePrice(price), parsePrice(cost));

  function recalcPrice(newCost: string, newPct: string) {
    const c = parsePrice(newCost);
    const p = Number(newPct);
    if (c > 0 && p > 0 && p < 1000) setPrice(maskCurrency(String(Math.round(c * (1 + p / 100)))));
  }

  function handleCostChange(val: string) {
    const masked = maskCurrency(val);
    setCost(masked);
    if (pct) recalcPrice(masked, pct);
  }

  function handlePctChange(val: string) {
    const digits = val.replace(/\D/g, "").slice(0, 4);
    setPct(digits);
    recalcPrice(cost, digits);
  }

  return (
    <>
      <ActionForm action={saveProduct} className="flex flex-col gap-4" id="product-form">
        {product && <input type="hidden" name="id" value={product.id} />}
        <div>
          <label className="label" htmlFor="p-name">
            Nome
          </label>
          <input
            id="p-name"
            name="name"
            className="input"
            defaultValue={product?.name}
            placeholder="Ex.: Brownie de Ninho"
            required
          />
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="label" htmlFor="p-price">
              Preço de venda
            </label>
            <span className="input-wrap border-[1.5px] border-ink">
              <span className="text-[15px] text-muted">R$</span>
              <input
                id="p-price"
                name="price"
                inputMode="decimal"
                placeholder="0,00"
                value={price}
                onChange={(e) => { setPrice(maskCurrency(e.target.value)); setPct(""); }}
                className="num font-semibold"
                autoComplete="off"
                required
              />
            </span>
          </div>
          <div>
            <label className="label" htmlFor="p-cost">
              Custo por unidade
            </label>
            <span className="input-wrap">
              <span className="text-[15px] text-muted">R$</span>
              <input
                id="p-cost"
                name="cost"
                inputMode="decimal"
                placeholder="opcional"
                value={cost}
                onChange={(e) => handleCostChange(e.target.value)}
                className="num"
                autoComplete="off"
              />
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-line bg-subtle px-3.5 py-2.5">
          <span className="flex-1 text-[13px] text-muted">Lucro desejado sobre o custo</span>
          <span className="input-wrap h-9 w-20 shrink-0">
            <input
              type="text"
              inputMode="numeric"
              value={pct}
              onChange={(e) => handlePctChange(e.target.value)}
              placeholder="0"
              className="num min-w-0 flex-1 bg-transparent text-right text-sm font-semibold outline-none"
              aria-label="Percentual de lucro sobre o custo"
            />
            <span className="text-[15px] text-muted">%</span>
          </span>
        </div>

        <div className="card flex flex-col gap-2.5 p-3.5" aria-live="polite">
          <div className="flex items-baseline justify-between">
            <span className="text-[13px] text-muted">Lucro por unidade</span>
            <span className={`num font-display text-[22px] font-bold ${m ? m.tone : "text-faint"}`}>
              {m ? brl(m.profit) : "—"}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-subtle">
            <div
              className={`h-full ${m ? m.bar : ""}`}
              style={{ width: `${m ? Math.max(0, Math.min(100, m.pct)) : 0}%` }}
            />
          </div>
          <div className="num text-xs text-muted">
            {m
              ? `Margem de ${m.pct}% · a cada ${brl(parsePrice(price))} vendido, ${brl(m.profit)} é lucro`
              : "Preencha preço e custo para ver a margem"}
          </div>
        </div>

        <div className="card flex items-center gap-3 p-3.5">
          <span className="flex-1">
            <span className="block text-[15px] font-medium">Disponível para venda</span>
            <span className="mt-0.5 block text-xs text-muted">Aparece na tela de novo pedido</span>
          </span>
          <input type="hidden" name="active" value={active ? "on" : ""} />
          <Switch on={active} onClick={() => setActive(!active)} label="Disponível para venda" size="md" />
        </div>

        {product && (
          <p className="text-xs leading-snug text-muted">
            Mudar o preço vale só para pedidos novos. O que já foi lançado continua com o valor antigo.
          </p>
        )}

        <BottomBar>
          {product && (
            <button
              type="submit"
              form="product-delete"
              aria-label="Excluir produto"
              className="flex h-13 w-13 shrink-0 items-center justify-center rounded-[14px] border border-line bg-surface text-danger"
              onClick={(e) => {
                if (!window.confirm(`Excluir ${product.name}?`)) e.preventDefault();
              }}
            >
              <IconTrash />
            </button>
          )}
          <Submit className="btn flex-1">{product ? "Salvar alterações" : "Cadastrar produto"}</Submit>
        </BottomBar>
      </ActionForm>
      {product && (
        <ActionForm action={deleteProduct} id="product-delete">
          <input type="hidden" name="id" value={product.id} />
        </ActionForm>
      )}
    </>
  );
}
