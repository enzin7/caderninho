"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setShipmentStatus } from "@/app/actions";
import { OFFLINE_MSG, toast, toastResult } from "@/lib/action";
import { STATUS, statusFlow, type DeliveryKindKey, type StatusKey } from "@/lib/shipping";
import { IconCalendar } from "./Icons";

export type Row = {
  id: number;
  customerId: number;
  name: string;
  desc: string;
  dd: string;
  wd: string;
  kind: DeliveryKindKey;
  status: StatusKey;
  trackingCode: string;
};

/** Linha de "Próximas postagens": "Postei"/"Entregue" num toque; tocar no nome abre status, rastreio e agenda. */
export default function ShipmentRow({ row, tone }: { row: Row; tone: string }) {
  const [open, setOpen] = useState(false);
  const [doneNow, setDoneNow] = useState(false);
  const [tracking, setTracking] = useState(row.trackingCode);
  const [pending, start] = useTransition();
  const router = useRouter();
  const ship = row.kind === "SHIPPING";
  const final: StatusKey = ship ? "POSTADO" : "ENTREGUE";

  const update = (status: StatusKey, withTracking = false) =>
    start(async () => {
      const fd = new FormData();
      fd.set("id", String(row.id));
      fd.set("status", status);
      if (withTracking) fd.set("trackingCode", tracking);
      try {
        const r = await setShipmentStatus(fd);
        toastResult(r);
        if (r.ok) {
          if (status === final) setDoneNow(true);
          router.refresh();
        }
      } catch {
        toast(OFFLINE_MSG, "error");
      }
    });

  return (
    <div className={`card ${doneNow ? "opacity-55" : ""}`}>
      <div className="flex items-center gap-3 px-3.5 py-3">
        <span className="num w-11 shrink-0 text-center leading-[1.1]">
          <span className={`block text-lg font-bold ${tone}`}>{row.dd}</span>
          <span className="block text-[10px] text-muted uppercase">{row.wd}</span>
        </span>
        <button type="button" className="min-w-0 flex-1 text-left" aria-expanded={open} onClick={() => setOpen(!open)}>
          <span className="block truncate text-[15px] font-semibold">{row.name}</span>
          <span className="block truncate text-xs text-muted">{row.desc}</span>
        </button>
        <button
          type="button"
          disabled={pending || doneNow}
          onClick={() => update(final, ship)}
          className={`h-10 shrink-0 rounded-[10px] border px-3 text-[13px] font-semibold ${
            doneNow ? "border-line text-muted" : "border-ink bg-ink text-paper"
          }`}
        >
          {doneNow ? (ship ? "Postado" : "Entregue") : ship ? "Postei" : "Entregue"}
        </button>
      </div>
      {open && !doneNow && (
        <div className="flex flex-col gap-2.5 border-t border-line-2 px-3.5 py-3">
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Status">
            {statusFlow(row.kind).map((st) => (
              <button
                key={st}
                type="button"
                role="radio"
                aria-checked={row.status === st}
                disabled={pending}
                onClick={() => update(st, ship && st === "POSTADO")}
                className={`h-8 rounded-full border px-3 text-xs font-medium ${
                  row.status === st ? "border-ink bg-ink text-paper" : "border-line bg-surface text-ink-2"
                }`}
              >
                {STATUS[st]}
              </button>
            ))}
          </div>
          {ship && (
            <input
              className="input h-11"
              placeholder="Código de rastreio (opcional)"
              aria-label="Código de rastreio"
              value={tracking}
              onChange={(e) => setTracking(e.target.value.toUpperCase())}
            />
          )}
          <div className="grid grid-cols-2 gap-2">
            <Link href={`/clientes/${row.customerId}`} className="btn-ghost">
              Abrir cliente
            </Link>
            <a href={`/envios/${row.id}/agenda`} className="btn-ghost">
              <IconCalendar size={16} />
              Agenda
            </a>
          </div>
          <button
            type="button"
            disabled={pending}
            onClick={() => window.confirm("Cancelar esta entrega? O pedido continua no fiado.") && update("CANCELADO")}
            className="py-1 text-sm font-medium text-danger"
          >
            Cancelar entrega
          </button>
        </div>
      )}
    </div>
  );
}
