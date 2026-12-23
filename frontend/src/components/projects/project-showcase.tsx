import Link from "next/link";
import { Reveal } from "@/components/ui/reveal";
import { Tilt } from "@/components/ui/tilt";
import { Placeholder } from "@/components/ui/placeholder";
import { isDocumented, projects } from "@/lib/content";
import type { Project } from "@/lib/schema";
import { Thumbnail } from "./thumbnail";

/** Documented projects get full-width rows. Projects that wait for details share a smaller row. */
export function ProjectShowcase({ headingLevel = 3 }: { headingLevel?: 2 | 3 }) {
  const Heading = `h${headingLevel}` as const;
  const full = projects.filter(isDocumented);
  const pending = projects.filter((p) => !isDocumented(p));
  return (
    <div className="space-y-20 md:space-y-28">
      {full.map((p, i) => (
        <Reveal key={p.slug}>
          <article className="grid items-center gap-8 lg:grid-cols-12 lg:gap-14">
            <Link href={`/projects/${p.slug}`} tabIndex={-1} aria-hidden data-cursor-label="Open" className={`block lg:col-span-7 ${i % 2 ? "lg:order-2" : ""}`}>
              <Tilt className="rounded-[1.75rem] border border-line shadow-[0_30px_80px_-40px_var(--glow)]">
                <Thumbnail project={p} sizes="(min-width: 64rem) 44rem, 100vw" />
              </Tilt>
            </Link>
            <div className="lg:col-span-5">
              <p className="text-base text-violet-text">{p.category}</p>
              <Heading className="mt-2 text-project">
                <Link href={`/projects/${p.slug}`} className="transition-colors hover:text-violet-text">{p.name}</Link>
              </Heading>
              <p className="mt-4 text-muted">{p.summary}</p>
              <Contribution project={p} />
              <TechnologyList names={p.technologies.map((t) => t.name).slice(0, 6)} />
              <ProjectLinks project={p} />
            </div>
          </article>
        </Reveal>
      ))}
      {pending.length > 0 && <div className="grid gap-10 md:grid-cols-2">
        {pending.map((p) => (
          <Reveal key={p.slug}>
            <article>
              <Link href={`/projects/${p.slug}`} tabIndex={-1} aria-hidden data-cursor-label="Open">
                <Tilt className="rounded-[1.25rem] border border-line"><Thumbnail project={p} sizes="(min-width: 48rem) 36rem, 100vw" /></Tilt>
              </Link>
              <p className="mt-6 text-base text-violet-text">{p.category}</p>
              <Heading className="mt-1 text-2xl">
                <Link href={`/projects/${p.slug}`} className="transition-colors hover:text-violet-text">{p.name}</Link>
              </Heading>
              <p className="mt-3 mb-4 text-muted">{p.summary}</p>
              <Placeholder>status, contribution, technologies and links.</Placeholder>
            </article>
          </Reveal>
        ))}
      </div>}
    </div>
  );
}

function Contribution({ project }: { project: Project }) {
  return (
    <div className="mt-5 space-y-3 text-base">
      {project.status && <p><span className="font-medium">{project.status.label}.</span> <span className="text-muted">{project.status.detail}</span></p>}
      {project.contribution ? <p className="text-muted">{project.contribution}</p> : <Placeholder>personal contribution.</Placeholder>}
    </div>
  );
}

export function TechnologyList({ names }: { names: string[] }) {
  return (
    <ul aria-label="Technologies" className="mt-6 flex flex-wrap gap-x-4 gap-y-1 font-mono text-meta text-muted">
      {names.map((n) => <li key={n}>{n}</li>)}
    </ul>
  );
}

function ProjectLinks({ project: p }: { project: Project }) {
  return (
    <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
      {p.demoUrl && <a href={p.demoUrl} className="link" target="_blank" rel="noreferrer" aria-label={`Open live app: ${p.name}`}>Open live app</a>}
      <Link href={`/projects/${p.slug}`} className="link">Read about {p.name}</Link>
      {p.repoUrl && <a href={p.repoUrl} className="link" target="_blank" rel="noreferrer" aria-label={`${p.name} source code on GitHub`}>Source code</a>}
    </p>
  );
}
