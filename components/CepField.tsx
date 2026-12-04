"use client";

import { useRef, useState } from "react";

type Props = {
  defaultCep?: string | null;
  defaultNumber?: string | null;
  defaultStreet?: string | null;
  defaultDistrict?: string | null;
  defaultCity?: string | null;
  defaultUf?: string | null;
  defaultComplement?: string | null;
};

/** Campo CEP que busca o endereço no ViaCEP ao completar 8 dígitos. */
export default function CepField({
  defaultCep,
  defaultNumber,
  defaultStreet,
  defaultDistrict,
  defaultCity,
  defaultUf,
  defaultComplement,
}: Props) {
  const [loading, setLoading] = useState(false);
  const streetRef = useRef<HTMLInputElement>(null);
  const districtRef = useRef<HTMLInputElement>(null);
  const cityRef = useRef<HTMLInputElement>(null);
  const ufRef = useRef<HTMLInputElement>(null);

  async function fetchCep(raw: string) {
    const digits = raw.replace(/\D/g, "");
    if (digits.length !== 8) return;
    setLoading(true);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
      if (!res.ok) return;
      const data = await res.json();
      if (data.erro) return;
      if (streetRef.current) streetRef.current.value = data.logradouro ?? "";
      if (districtRef.current) districtRef.current.value = data.bairro ?? "";
      if (cityRef.current) cityRef.current.value = data.localidade ?? "";
      if (ufRef.current) ufRef.current.value = (data.uf ?? "").toUpperCase();
    } catch {
      // ViaCEP indisponível: pessoa preenche à mão
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="addr-cep">
            CEP {loading && <span className="font-normal text-muted">buscando…</span>}
          </label>
          <input
            id="addr-cep"
            name="cep"
            defaultValue={defaultCep ?? ""}
            inputMode="numeric"
            placeholder="00000-000"
            className="input"
            onChange={(e) => fetchCep(e.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor="addr-number">
            Número
          </label>
          <input
            id="addr-number"
            name="number"
            defaultValue={defaultNumber ?? ""}
            placeholder="Ex.: 123"
            className="input"
          />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="addr-street">
          Rua / Avenida
        </label>
        <input
          id="addr-street"
          name="street"
          ref={streetRef}
          defaultValue={defaultStreet ?? ""}
          placeholder="Preenchido pelo CEP"
          className="input"
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="addr-district">
            Bairro
          </label>
          <input
            id="addr-district"
            name="district"
            ref={districtRef}
            defaultValue={defaultDistrict ?? ""}
            className="input"
          />
        </div>
        <div>
          <label className="label" htmlFor="addr-city">
            Cidade
          </label>
          <input id="addr-city" name="city" ref={cityRef} defaultValue={defaultCity ?? ""} className="input" />
        </div>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className="label" htmlFor="addr-uf">
            UF
          </label>
          <input
            id="addr-uf"
            name="uf"
            ref={ufRef}
            defaultValue={defaultUf ?? ""}
            maxLength={2}
            placeholder="MG"
            className="input uppercase"
          />
        </div>
        <div className="col-span-2">
          <label className="label" htmlFor="addr-complement">
            Complemento
          </label>
          <input
            id="addr-complement"
            name="complement"
            defaultValue={defaultComplement ?? ""}
            placeholder="Apto, bloco… (opcional)"
            className="input"
          />
        </div>
      </div>
    </div>
  );
}
