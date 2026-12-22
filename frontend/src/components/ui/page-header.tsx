import type { ReactNode } from "react";

export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="shell pt-36 pb-14 md:pt-44 md:pb-20">
      <h1 className="max-w-[16ch] text-hero">{title}</h1>
      {children && <div className="mt-6 max-w-[62ch] text-lg text-muted">{children}</div>}
    </header>
  );
}
