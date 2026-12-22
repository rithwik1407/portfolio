import { showPlaceholders } from "@/lib/site";

/** Marks information the owner still has to supply. Hidden when placeholders are switched off. */
export function Placeholder({ children }: { children: string }) {
  if (!showPlaceholders) return null;
  return (
    <p data-placeholder className="border-l-2 border-dashed border-note py-1 pl-4 text-base text-muted">
      <strong className="font-medium text-note">To be added: </strong>
      {children}
    </p>
  );
}
