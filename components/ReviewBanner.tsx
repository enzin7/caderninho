"use client";

import Link from "next/link";
import { useState } from "react";

export default function ReviewBanner() {
  const [visible, setVisible] = useState(true);
  if (!visible) return null;

  function snooze() {
    const exp = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toUTCString();
    document.cookie = `cd_review_snooze=1; expires=${exp}; path=/; SameSite=Lax`;
    setVisible(false);
  }

  return (
    <div className="card p-4">
      <p className="text-[15px] font-semibold">Você tem 1 minutinho?</p>
      <p className="mt-0.5 text-sm text-muted">Sua opinião nos ajuda a melhorar o Caderninho.</p>
      <div className="mt-3 flex gap-2">
        <Link href="/avaliacao" className="btn flex h-10 flex-1 items-center justify-center text-sm">
          Avaliar agora
        </Link>
        <button type="button" onClick={snooze} className="btn-ghost h-10 flex-1 text-sm">
          Depois
        </button>
      </div>
    </div>
  );
}
