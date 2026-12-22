import type { ReactNode } from "react";

/** Home page section: heading on the left, optional link on the right, content below. */
export function Section({ id, title, action, children }: { id: string; title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="shell pt-28 md:pt-40">
      <div className="mb-12 flex flex-wrap items-end justify-between gap-x-8 gap-y-4 md:mb-16">
        <h2 id={`${id}-title`} className="max-w-[18ch] text-section">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
