"use client";

import { useState } from "react";

export function CopyEmail({ email }: { email: string }) {
  const [status, setStatus] = useState("");
  return (
    <span className="inline-flex items-center gap-3">
      <button
        type="button"
        className="link text-base"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(email);
            setStatus("Copied");
          } catch {
            setStatus("Select the address to copy it");
          }
        }}
      >
        Copy address
      </button>
      <span role="status" className="text-base text-muted">{status}</span>
    </span>
  );
}
