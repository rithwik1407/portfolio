import type { ReactNode } from "react";
import { Reveal } from "./reveal";

export type TimelineItem = { key: string; when: string | null; title: string; body: ReactNode };

export function Timeline({ items, level = 3 }: { items: TimelineItem[]; level?: 2 | 3 }) {
  const Heading = `h${level}` as const;
  const dated = items.some((i) => i.when);
  return (
    <ol className="relative space-y-12 border-l border-line pl-8 md:pl-12">
      {items.map((item) => (
        <li key={item.key} className="relative">
          <span aria-hidden className="absolute top-2.5 -left-8 size-3 -translate-x-1/2 rounded-full bg-violet ring-4 ring-bg md:-left-12" />
          <Reveal className={dated ? "grid gap-x-10 gap-y-1 md:grid-cols-[10rem_1fr]" : ""}>
            {dated && <p className="pt-1 text-base text-muted">{item.when}</p>}
            <div>
              <Heading className="text-2xl">{item.title}</Heading>
              <div className="mt-2 max-w-[60ch] space-y-3 text-muted">{item.body}</div>
            </div>
          </Reveal>
        </li>
      ))}
    </ol>
  );
}
