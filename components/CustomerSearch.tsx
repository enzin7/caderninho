"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { createCustomer } from "@/app/actions";
import { brl, prettyPhone, type CustomerType } from "@/lib/format";
import Submit from "./Submit";
import CustomerTypeBadge from "./CustomerTypeBadge";
import CustomerTypePicker from "./CustomerTypePicker";
import ActionForm from "./ActionForm";

type C = { id: number; name: string; phone: string; type: CustomerType; open: number };

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export default function CustomerSearch({ customers }: { customers: C[] }) {
  const [q, setQ] = useState("");
  const [creating, setCreating] = useState(false);

  const results = useMemo(() => {
    const t = norm(q.trim());
    const digits = q.replace(/\D/g, "");
    if (!t) return customers;
    return customers.filter((c) => norm(c.name).includes(t) || (digits.length >= 3 && c.phone.includes(digits)));
  }, [q, customers]);

  const looksLikePhone = /^\+?[\d\s()-]{8,}$/.test(q.trim());

  return (
    <div className="space-y-3">
      <input
        className="input"
        placeholder="🔍 Buscar por nome ou telefone"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setCreating(false);
        }}
      />

      {results.map((c) => (
        <Link
          key={c.id}
          href={`/clientes/${c.id}`}
          className="card flex items-center justify-between active:bg-stone-50"
        >
          <div>
            <div className="flex items-center gap-2 font-semibold">
              {c.name} <CustomerTypeBadge type={c.type} />
            </div>
            <div className={`text-sm ${c.phone ? "text-stone-500" : "text-stone-400 italic"}`}>
              {prettyPhone(c.phone)}
            </div>
          </div>
          {c.open > 0 ? (
            <span className="rounded-full bg-amber-100 px-3 py-1 text-sm font-semibold text-amber-800">
              {brl(c.open)}
            </span>
          ) : (
            <span className="text-stone-300">›</span>
          )}
        </Link>
      ))}

      {results.length === 0 && !creating && (
        <div className="card text-center">
          <p className="mb-3 text-stone-500">Nenhum cliente encontrado.</p>
          <button className="btn w-full" onClick={() => setCreating(true)}>
            + Cadastrar {q && !looksLikePhone ? `"${q}"` : "cliente"}
          </button>
        </div>
      )}

      {creating ? (
        <ActionForm action={createCustomer} className="card space-y-3">
          <h2 className="font-bold">Novo cliente</h2>
          <div>
            <label className="label">Nome</label>
            <input name="name" className="input" required defaultValue={looksLikePhone ? "" : q} />
          </div>
          <div>
            <label className="label">
              WhatsApp com DDD <span className="font-normal text-stone-400">(opcional)</span>
            </label>
            <input
              name="phone"
              className="input"
              inputMode="tel"
              placeholder="34 99999-9999"
              defaultValue={looksLikePhone ? q : ""}
              pattern="[\d\s\(\)+\-]{10,}"
            />
          </div>
          <CustomerTypePicker />
          <div className="flex gap-2">
            <button type="button" className="btn-ghost flex-1" onClick={() => setCreating(false)}>
              Cancelar
            </button>
            <Submit className="btn flex-1">Salvar</Submit>
          </div>
        </ActionForm>
      ) : (
        results.length > 0 && (
          <button className="btn-ghost w-full" onClick={() => setCreating(true)}>
            + Novo cliente
          </button>
        )
      )}
    </div>
  );
}
