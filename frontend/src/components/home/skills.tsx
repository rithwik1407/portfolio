"use client";

import Link from "next/link";
import * as m from "motion/react-m";
import { useRef, useState, type KeyboardEvent } from "react";

export type SkillCategory = { id: string; name: string; summary: string; skills: { name: string; projects: { slug: string; name: string }[] }[] };

/** Skill categories as tabs. Each skill points to the projects that use it instead of a made-up score. */
export function Skills({ categories }: { categories: SkillCategory[] }) {
  const [selected, setSelected] = useState(categories[0]!.id);
  const tabs = useRef<Record<string, HTMLButtonElement | null>>({});
  const current = categories.find((c) => c.id === selected)!;

  function onKeyDown(event: KeyboardEvent) {
    const index = categories.findIndex((c) => c.id === selected);
    const moves: Record<string, number> = { ArrowDown: index + 1, ArrowRight: index + 1, ArrowUp: index - 1, ArrowLeft: index - 1, Home: 0, End: categories.length - 1 };
    const target = moves[event.key];
    if (target === undefined) return;
    event.preventDefault();
    const next = categories[(target + categories.length) % categories.length]!;
    setSelected(next.id);
    tabs.current[next.id]?.focus();
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[19rem_1fr] lg:gap-16">
      <div role="tablist" aria-label="Skill categories" onKeyDown={onKeyDown} className="flex flex-wrap gap-2 lg:flex-col lg:gap-0">
        {categories.map((c) => (
          <button
            key={c.id}
            ref={(el) => { tabs.current[c.id] = el; }}
            type="button"
            role="tab"
            id={`skill-tab-${c.id}`}
            aria-selected={c.id === selected}
            aria-controls="skill-panel"
            tabIndex={c.id === selected ? 0 : -1}
            onClick={() => setSelected(c.id)}
            className="rounded-full border border-line px-4 py-2 text-left font-display text-base text-muted transition-colors hover:text-text aria-selected:border-violet aria-selected:text-text lg:rounded-none lg:border-0 lg:border-l-2 lg:border-line lg:py-3 lg:pl-6 lg:text-2xl"
          >
            {c.name}
          </button>
        ))}
      </div>
      <div id="skill-panel" role="tabpanel" aria-labelledby={`skill-tab-${selected}`} tabIndex={0}>
        <m.div key={selected} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.3 }}>
          <p className="text-muted">{current.summary}</p>
          <dl className="mt-5 border-t border-line">
            {current.skills.map((s) => (
              <div key={s.name} className="grid gap-x-8 gap-y-1 border-b border-line py-4 sm:grid-cols-[14rem_1fr] sm:items-baseline">
                <dt className="font-display text-xl">{s.name}</dt>
                <dd className="flex flex-wrap gap-x-5 text-base text-muted">
                  {s.projects.map((p) => <Link key={p.slug} href={`/projects/${p.slug}`} className="link">{p.name}</Link>)}
                </dd>
              </div>
            ))}
          </dl>
        </m.div>
      </div>
    </div>
  );
}
