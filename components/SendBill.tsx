"use client";

import { toast } from "@/lib/action";

/** Copia o texto na hora do toque (precisa ser dentro do gesto do usuário). */
async function copyText(text: string): Promise<boolean> {
  const fallback = () => {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {}
    ta.remove();
    return ok;
  };
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {}
  return fallback();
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
  return (
    <a
      href={waUrl}
      target="_blank"
      className={className}
      onClick={() => {
        if (pix)
          copyText(pix).then((ok) =>
            ok
              ? toast("Código PIX copiado. Envie a cobrança e depois cole e envie o código.", "info")
              : toast("Não consegui copiar o código PIX. Use “Ver mensagem” na Cobrança e copie de lá.", "warning"),
          );
        else toast("Sem chave PIX na Config: a cobrança vai sem o código.", "warning");
        // Marcar como enviado só depois que o navegador abriu o link: se o estado mudar
        // durante o clique, o "Enviar próximo" é redesenhado com o href do PRÓXIMO cliente
        // antes da navegação, e o WhatsApp abria a cobrança da pessoa errada.
        if (onSent) setTimeout(onSent, 0);
      }}
    >
      {children}
    </a>
  );
}
