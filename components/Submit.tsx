"use client";

import { useFormStatus } from "react-dom";
import { useActionPending } from "./ActionForm";

export default function Submit({
  children,
  className = "btn",
  confirm: confirmMsg,
}: {
  children: React.ReactNode;
  className?: string;
  confirm?: string;
}) {
  const status = useFormStatus();
  const pending = useActionPending() ?? status.pending;
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className={className}
      onClick={(e) => {
        if (confirmMsg && !window.confirm(confirmMsg)) e.preventDefault();
      }}
    >
      {pending ? "..." : children}
    </button>
  );
}
