"use client";

import { useEffect, useState } from "react";

/** Copia o texto na hora do toque (precisa ser dentro do gesto do usuário). */
function copyText(text: string) {
  const fallback = () => {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
    } catch {}
    ta.remove();
  };
  try {
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).catch(fallback);
    else fallback();
  } catch {
    fallback();
  }
}

/**
 * Botão que abre o WhatsApp com a cobrança (1ª mensagem) e, no mesmo toque,
 * copia o código PIX: no WhatsApp a pessoa envia a cobrança, cola e envia o código (2ª mensagem).
 */
export default function SendBill({
  waUrl,
  pix,
  onSent,
  className,
  children,
}: {
  waUrl: string;
  pix: string;
  onSent?: () => void;
  className?: string;
  children: React.ReactNode;
}) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 6000);
    return () => clearTimeout(t);
  }, [copied]);

  return (
    <>
      <a
        href={waUrl}
        target="_blank"
        className={className}
        onClick={() => {
          if (pix) {
            copyText(pix);
            setCopied(true);
          }
          // Marcar como enviado só depois que o navegador abriu o link: se o estado mudar
          // durante o clique, o "Enviar próximo" é redesenhado com o href do PRÓXIMO cliente
          // antes da navegação, e o WhatsApp abria a cobrança da pessoa errada.
          if (onSent) setTimeout(onSent, 0);
        }}
      >
        {children}
      </a>
      {copied && (
        <div
          role="status"
          className="fixed inset-x-4 bottom-24 z-40 mx-auto max-w-md rounded-2xl bg-choco px-4 py-3 text-center text-sm text-white shadow-lg"
        >
          📋 Código PIX copiado. Envie a cobrança e depois <b>cole e envie</b> o código.
        </div>
      )}
    </>
  );
}
