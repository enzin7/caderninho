"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { brl, initials, prettyPhone } from "@/lib/format";
import { IconSearch } from "./Icons";

type C = { id: number; name: string; phone: string; open: number; sales: number };

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Busca + (resumo em `children`) + lista de clientes. */
export default function CustomerSearch({ customers, children }: { customers: C[]; children?: React.ReactNode }) {
  const [q, setQ] = useState("");

  const results = useMemo(() => {
    const t = norm(q.trim());
    const digits = q.replace(/\D/g, "");
    if (!t) return customers;
    return customers.filter((c) => norm(c.name).includes(t) || (digits.length >= 3 && c.phone.includes(digits)));
  }, [q, customers]);

  const looksLikePhone = /^\+?[\d\s()-]{8,}$/.test(q.trim());
  const newHref = q.trim()
    ? `/clientes/novo?${looksLikePhone ? "tel" : "nome"}=${encodeURIComponent(q.trim())}`
    : "/clientes/novo";

  return (
    <>
      <label className="flex h-12 items-center gap-2.5 rounded-[14px] border border-line bg-surface px-3.5 focus-within:border-ink">
        <IconSearch className="text-muted" />
        <input
          type="search"
          placeholder="Buscar nome ou telefone"
          aria-label="Buscar cliente"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-faint"
        />
      </label>

      {children}

      {results.length > 0 ? (
        <div className="card rows overflow-hidden">
          {results.map((c) => (
            <Link
              key={c.id}
              href={`/clientes/${c.id}`}
              className="flex min-h-15 items-center gap-3 px-3.5 py-3 active:bg-paper"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-subtle text-[13px] font-semibold text-ink-2">
                {initials(c.name)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-medium">{c.name}</span>
                <span className="num block truncate text-xs text-muted">
                  {c.phone ? prettyPhone(c.phone) : "Sem WhatsApp"} ·{" "}
                  {c.open > 0 ? `${c.sales} ${c.sales === 1 ? "pedido" : "pedidos"}` : "em dia"}
                </span>
              </span>
              <span className={`num text-[15px] font-semibold ${c.open > 0 ? "text-ink" : "text-faint"}`}>
                {c.open > 0 ? brl(c.open) : "—"}
              </span>
            </Link>
          ))}
        </div>
      ) : (
        <div className="card p-5 text-center">
          <p className="mb-3 text-sm text-muted">
            {customers.length ? "Nenhum cliente encontrado." : "Nenhum cliente ainda. Cadastre o primeiro!"}
          </p>
          <Link href={newHref} className="btn w-full">
            Cadastrar {q.trim() && !looksLikePhone ? `“${q.trim()}”` : "cliente"}
          </Link>
        </div>
      )}
    </>
  );
}
