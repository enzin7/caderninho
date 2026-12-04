"use client";

import { useState } from "react";
import { fmtCep, onlyDigits } from "@/lib/shipping";

type C = {
  address: string;
  fullName: string;
  document: string;
  cep: string;
  street: string;
  number: string;
  district: string;
  city: string;
  uf: string;
};

/** Endereço completo do cliente (com "Faço envios" ligado). O CEP preenche o resto pelo ViaCEP. */
export default function CustomerShippingFields({ customer }: { customer?: Partial<C> }) {
  const [v, setV] = useState({
    fullName: customer?.fullName ?? "",
    document: customer?.document ?? "",
    cep: fmtCep(customer?.cep ?? ""),
    street: customer?.street ?? "",
    number: customer?.number ?? "",
    district: customer?.district ?? "",
    city: customer?.city ?? "",
    uf: customer?.uf ?? "",
  });
  const set = (k: keyof typeof v, val: string) => setV((x) => ({ ...x, [k]: val }));

  async function lookup(cep: string) {
    const d = onlyDigits(cep);
    if (d.length !== 8) return;
    try {
      const j = await (await fetch(`https://viacep.com.br/ws/${d}/json/`)).json();
      if (j.erro) return;
      setV((x) => ({
        ...x,
        street: j.logradouro || x.street,
        district: j.bairro || x.district,
        city: j.localidade || x.city,
        uf: j.uf || x.uf,
      }));
    } catch {}
  }

  const input = (name: keyof typeof v, label: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label className="label" htmlFor={`cs-${name}`}>
        {label}
      </label>
      <input
        {...extra}
        id={`cs-${name}`}
        name={name}
        className="input"
        value={v[name]}
        onChange={(e) => set(name, e.target.value)}
      />
    </div>
  );

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="section-title mb-2">Dados para envio (opcional)</legend>
      {input("fullName", "Nome completo", { autoComplete: "name" })}
      {input("document", "CPF ou CNPJ", { inputMode: "numeric" })}
      <div className="grid grid-cols-[120px_1fr] gap-2">
        <div>
          <label className="label" htmlFor="cs-cep">
            CEP
          </label>
          <input
            id="cs-cep"
            name="cep"
            className="input num"
            inputMode="numeric"
            autoComplete="postal-code"
            value={v.cep}
            onChange={(e) => {
              const c = fmtCep(e.target.value);
              set("cep", c);
              lookup(c);
            }}
          />
        </div>
        {input("number", "Número / compl.")}
      </div>
      {input("street", "Rua", { autoComplete: "address-line1" })}
      <div className="grid grid-cols-[1fr_1fr_64px] gap-2">
        {input("district", "Bairro")}
        {input("city", "Cidade", { autoComplete: "address-level2" })}
        {input("uf", "UF", { maxLength: 2 })}
      </div>
    </fieldset>
  );
}
