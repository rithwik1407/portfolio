"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useRef, type KeyboardEvent, type ReactNode } from "react";
import { ArchitectureExplorer } from "@/components/projects/architecture-explorer";
import { assistantConfigured } from "@/lib/assistant";
import type { Architecture } from "@/lib/schema";
import { Chat } from "./chat";
import { Interview } from "./interview";

const TABS = [
  { id: "ask", label: "Ask my portfolio" },
  { id: "architecture", label: "Explore architecture" },
  { id: "interview", label: "Practise an interview" },
] as const;
type Props = { projects: { slug: string; name: string; architecture: Architecture }[]; topics: { id: string; name: string }[] };

/** Three experiences on one page. The chosen tab lives in the URL, so it can be linked to. */
export function Studio({ projects, topics }: Props) {
  const router = useRouter();
  const params = useSearchParams();
  const tab = TABS.find((t) => t.id === params.get("tab"))?.id ?? "ask";
  const project = projects.find((p) => p.slug === params.get("project")) ?? projects[0]!;
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const go = (query: Record<string, string>) => router.replace(`/ai-studio?${new URLSearchParams(query)}`, { scroll: false });

  function onKeyDown(e: KeyboardEvent) {
    const move = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!move) return;
    e.preventDefault();
    const next = TABS[(TABS.findIndex((t) => t.id === tab) + move + TABS.length) % TABS.length]!;
    go({ tab: next.id });
    refs.current[next.id]?.focus();
  }

  return (
    <div>
      <div role="tablist" aria-label="AI Studio" onKeyDown={onKeyDown} className="mb-6 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button key={t.id} ref={(el) => { refs.current[t.id] = el; }} type="button" role="tab" id={`tab-${t.id}`} aria-controls="studio-panel" aria-selected={tab === t.id} tabIndex={tab === t.id ? 0 : -1} onClick={() => go({ tab: t.id })}
            className="rounded-full border border-line px-5 py-2.5 text-base text-muted transition-colors hover:text-text aria-selected:border-violet aria-selected:bg-elevated aria-selected:text-text">{t.label}</button>
        ))}
      </div>
      <div id="studio-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === "architecture" ? (
          <div>
            <div role="group" aria-label="Project" className="mb-6 flex flex-wrap gap-x-7 gap-y-2 font-display text-xl">
              {projects.map((p) => <button key={p.slug} type="button" aria-pressed={p === project} onClick={() => go({ tab, project: p.slug })} className="border-b-2 border-transparent py-1 text-muted aria-pressed:border-violet aria-pressed:text-text">{p.name}</button>)}
            </div>
            <ArchitectureExplorer key={project.slug} architecture={project.architecture} name={project.name} />
            <p className="mt-7"><Link className="link" href={`/projects/${project.slug}`}>Read about {project.name}</Link></p>
          </div>
        ) : assistantConfigured ? (
          <Panel tall={tab === "ask"}>
            {tab === "ask" ? <Chat /> : <Interview topics={topics} initial={params.get("topic") ? { topic: params.get("topic")!, question: params.get("question") ?? undefined } : undefined} />}
          </Panel>
        ) : (
          <Panel><Offline /></Panel>
        )}
      </div>
    </div>
  );
}

const Panel = ({ children, tall }: { children: ReactNode; tall?: boolean }) => (
  <div className={`overflow-clip rounded-[2rem] border border-line bg-surface ${tall ? "h-[min(46rem,82svh)]" : ""}`}>{children}</div>
);

function Offline() {
  return (
    <div className="p-7 md:p-10">
      <h2 className="text-2xl">The assistant isn&apos;t connected on this site yet</h2>
      <p className="mt-3 max-w-[56ch] text-muted">Everything it knows is also on these pages: <Link className="link" href="/projects">projects</Link>, <Link className="link" href="/about">background</Link> and <Link className="link" href="/achievements">achievements</Link>. The architecture explorer works without it.</p>
    </div>
  );
}
