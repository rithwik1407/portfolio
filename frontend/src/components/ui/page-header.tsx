import type { ReactNode } from "react";

export function PageHeader({ title, aside, children }: { title: string; aside?: ReactNode; children?: ReactNode }) {
  return (
    <header className="shell pt-36 pb-14 md:pt-44 md:pb-20">
      <div className={aside ? "grid items-center gap-12 lg:grid-cols-[1.4fr_1fr] lg:gap-20" : undefined}>
        <div>
          <h1 className="max-w-[16ch] text-hero">{title}</h1>
          {children && <div className="mt-6 max-w-[62ch] text-lg text-muted">{children}</div>}
        </div>
        {aside}
      </div>
    </header>
  );
}
