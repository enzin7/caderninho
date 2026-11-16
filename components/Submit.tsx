"use client";

import { useFormStatus } from "react-dom";

export default function Submit({
  children,
  className = "btn",
  confirm: confirmMsg,
}: {
  children: React.ReactNode;
  className?: string;
  confirm?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={className}
      onClick={(e) => {
        if (confirmMsg && !window.confirm(confirmMsg)) e.preventDefault();
      }}
    >
      {pending ? "..." : children}
    </button>
  );
}
