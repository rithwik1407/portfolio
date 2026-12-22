import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import type { Source } from "@/lib/assistant";

const BULLET = /^\s*[-*] /;

/** Turns bold text and [1] citations into elements. Everything else stays plain text, so no HTML is ever injected. */
function inline(text: string, sources: Source[]): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\[\d+\])/g).map((part, i) => {
    if (/^\*\*.+\*\*$/.test(part)) return <strong key={i} className="font-semibold">{part.slice(2, -2)}</strong>;
    const n = /^\[(\d+)\]$/.exec(part)?.[1];
    const source = n && sources.find((s) => s.n === Number(n));
    if (source)
      return <Link key={i} href={source.url} title={source.title} aria-label={`Source ${n}: ${source.title}`} className="mx-0.5 rounded bg-elevated px-1.5 py-0.5 font-mono text-[0.75em] text-violet-text">{n}</Link>;
    return <Fragment key={i}>{part}</Fragment>;
  });
}

export function Answer({ text, sources }: { text: string; sources: Source[] }) {
  return (
    <div className="space-y-3">
      {text.split(/\n{2,}/).map((block, i) => {
        const lines = block.split("\n");
        const bullets = lines.filter((l) => BULLET.test(l));
        const prose = lines.filter((l) => !BULLET.test(l)).join("\n");
        return (
          <div key={i} className="space-y-2">
            {prose && <p className="whitespace-pre-line">{inline(prose, sources)}</p>}
            {bullets.length > 0 && <ul className="list-disc space-y-1.5 pl-5">{bullets.map((l, j) => <li key={j}>{inline(l.replace(BULLET, ""), sources)}</li>)}</ul>}
          </div>
        );
      })}
    </div>
  );
}
