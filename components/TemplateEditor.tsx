"use client";

import { useState } from "react";

/** Prévia da mensagem de cobrança com as variáveis destacadas; "Editar mensagem" abre o texto. */
export default function TemplateEditor({ defaultValue }: { defaultValue: string }) {
  const [text, setText] = useState(defaultValue);
  const [editing, setEditing] = useState(false);
  const parts = text.split(/(\{(?:nome|itens|total|chave|pix)\})/g);

  return (
    <div className="card flex flex-col gap-2.5 p-3.5">
      {!editing && (
        <p className="text-[13px] leading-normal break-words whitespace-pre-line text-ink-2">
          {parts.map((p, i) =>
            /^\{\w+\}$/.test(p) ? (
              <span key={i} className="rounded bg-accent-soft px-1 font-semibold text-accent">
                {p.slice(1, -1)}
              </span>
            ) : (
              p
            ),
          )}
        </p>
      )}
      <textarea
        name="template"
        aria-label="Mensagem de cobrança"
        value={text}
        onChange={(e) => setText(e.target.value)}
        className={`input min-h-64 font-mono text-sm ${editing ? "" : "hidden"}`}
      />
      {editing && (
        <p className="text-xs leading-relaxed text-muted">
          Variáveis: <code>{"{nome}"}</code> <code>{"{itens}"}</code> <code>{"{total}"}</code> <code>{"{chave}"}</code>{" "}
          <code>{"{pix}"}</code>. O <code>{"{pix}"}</code> vira o aviso “o código vem na próxima mensagem”: o copia e
          cola, já com o valor, é copiado ao tocar em Enviar e vai sozinho numa 2ª mensagem, para o cliente copiar
          fácil.
        </p>
      )}
      <button type="button" className="btn-ghost h-10" onClick={() => setEditing(!editing)}>
        {editing ? "Ver prévia" : "Editar mensagem"}
      </button>
    </div>
  );
}
