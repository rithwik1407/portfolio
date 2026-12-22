import type { NodeKind } from "@/lib/schema";

/** Colour and outline differ for every kind, so the diagram reads without relying on colour alone. */
export const KINDS: Record<NodeKind, { label: string; color: string; shape: string }> = {
  frontend: { label: "Frontend", color: "var(--cyan)", shape: "rounded-2xl" },
  backend: { label: "Backend", color: "var(--muted)", shape: "rounded-md" },
  ai: { label: "AI", color: "var(--violet)", shape: "rounded-tl-2xl rounded-br-2xl rounded-tr-sm rounded-bl-sm" },
  database: { label: "Database", color: "var(--kind-data)", shape: "rounded-[50%/22%]" },
  external: { label: "External", color: "var(--muted)", shape: "rounded-md border-dashed" },
};
