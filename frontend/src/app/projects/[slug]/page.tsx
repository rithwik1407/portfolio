import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { ArchitectureExplorer } from "@/components/projects/architecture-explorer";
import { Thumbnail } from "@/components/projects/thumbnail";
import { ButtonLink } from "@/components/ui/button";
import { Placeholder } from "@/components/ui/placeholder";
import { getProject, projects } from "@/lib/content";
import { pageMetadata } from "@/lib/metadata";
import type { NodeKind } from "@/lib/schema";
import { showPlaceholders } from "@/lib/site";

export const dynamicParams = false;
export const generateStaticParams = () => projects.map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }: PageProps<"/projects/[slug]">): Promise<Metadata> {
  const project = getProject((await params).slug);
  return project ? pageMetadata(project.name, project.summary, `/projects/${project.slug}`) : {};
}

const GROUPS: [NodeKind, string][] = [["frontend", "Frontend"], ["backend", "Backend"], ["ai", "AI"], ["database", "Data"], ["external", "Services"]];

/** A titled block, or a marked placeholder when the facts are missing. */
function Block({ title, missing, children }: { title: string; missing?: string | false; children?: ReactNode }) {
  if (missing && !showPlaceholders) return null;
  return (
    <section className="grid gap-x-14 gap-y-4 border-t border-line py-10 md:py-14 lg:grid-cols-[17rem_1fr]">
      <h2 className="text-3xl">{title}</h2>
      <div className="max-w-[66ch] text-lg text-muted">{missing ? <Placeholder>{missing}</Placeholder> : children}</div>
    </section>
  );
}

export default async function ProjectPage({ params }: PageProps<"/projects/[slug]">) {
  const project = getProject((await params).slug);
  if (!project) notFound();
  const p = project;
  const next = projects[(projects.indexOf(p) + 1) % projects.length]!;

  const list = (items: { title: string; detail: string }[]) => (
    <ul className="space-y-5">
      {items.map((i) => <li key={i.title}><h3 className="font-sans text-lg font-semibold tracking-normal text-text">{i.title}</h3><p className="mt-1">{i.detail}</p></li>)}
    </ul>
  );

  return (
    <article>
      <header className="shell grid items-center gap-10 pt-32 pb-16 md:pt-40 lg:grid-cols-[1fr_1.05fr] lg:gap-16">
        <div>
          <p className="text-violet-text">{p.category}</p>
          <h1 className="mt-3 text-[clamp(2.6rem,1.6rem+4vw,4.5rem)]">{p.name}</h1>
          <p className="mt-6 text-lg text-muted">{p.summary}</p>
          {p.status && <p className="mt-5 text-base"><span className="font-medium">{p.status.label}.</span> <span className="text-muted">{p.status.detail}</span></p>}
          {(p.repoUrl || p.demoUrl) && (
            <div className="mt-8 flex flex-wrap gap-3">
              {p.demoUrl && <ButtonLink href={p.demoUrl}>Open live app</ButtonLink>}
              {p.repoUrl && <ButtonLink href={p.repoUrl} variant={p.demoUrl ? "secondary" : "primary"}>View source code</ButtonLink>}
            </div>
          )}
          {!p.repoUrl && <div className="mt-6"><Placeholder>status, source code and live demo links.</Placeholder></div>}
        </div>
        <figure>
          <div className="rounded-[1.75rem] border border-line"><Thumbnail project={p} preload sizes="(min-width: 64rem) 38rem, 100vw" /></div>
          {p.thumbnail.illustrative && <figcaption className="mt-3 text-meta text-muted">Illustration, not a screenshot</figcaption>}
        </figure>
      </header>

      <div className="shell">
        <Block title="Overview" missing={!p.overview && "what the project does and who it is for."}><p>{p.overview}</p></Block>
        <Block title="Problem" missing={!p.problem && "the problem it set out to solve."}><p>{p.problem}</p></Block>
        <Block title="Solution" missing={!p.solution && "how it solves the problem."}><p>{p.solution}</p></Block>
        <Block title="My contribution" missing={!p.contribution && `what I built myself.${p.team ? ` ${p.team}` : ""}`}><p>{p.contribution}</p></Block>
        <Block title="Technology" missing={p.technologies.length === 0 && "the technology stack."}>
          <dl className="space-y-3">
            {GROUPS.map(([kind, label]) => {
              const names = p.technologies.filter((t) => t.group === kind).map((t) => t.name);
              return names.length > 0 && (
                <div key={kind} className="grid gap-x-6 sm:grid-cols-[8rem_1fr]"><dt className="text-text">{label}</dt><dd className="font-mono text-base">{names.join(", ")}</dd></div>
              );
            })}
          </dl>
        </Block>
      </div>

      {p.architecture ? (
        <section aria-labelledby="architecture" className="border-y border-line bg-surface/50 py-14 md:py-20">
          <div className="shell">
            <h2 id="architecture" className="text-section">Architecture</h2>
            <p className="mt-3 mb-8 max-w-[60ch] text-muted">Select a component to see what it does, or step through a data flow.</p>
            <ArchitectureExplorer architecture={p.architecture} name={p.name} />
          </div>
        </section>
      ) : (
        <div className="shell"><Block title="Architecture" missing="the components and how data moves between them." /></div>
      )}

      <div className="shell">
        <Block title="Key features" missing={p.features.length === 0 && "the main features."}>{list(p.features)}</Block>
        <Block title="Engineering challenges" missing={p.challenges.length === 0 && "the hard parts and how they were solved."}>{list(p.challenges)}</Block>

        {p.screenshots.length > 0 && (
          <section className="border-t border-line py-14">
            <h2 className="mb-8 text-3xl">Screenshots</h2>
            <div className="grid gap-6 lg:grid-cols-2">
              {p.screenshots.map((s) => <Image key={s.src} src={s.src} alt={s.alt} width={1440} height={900} quality={90} sizes="(min-width: 64rem) 37rem, 100vw" className="w-full rounded-2xl border border-line" />)}
            </div>
          </section>
        )}

        <nav aria-label="More projects" className="flex flex-wrap items-baseline justify-between gap-4 border-t border-line pt-10">
          <Link href="/projects" className="link">All projects</Link>
          <p className="font-display text-2xl">Next: <Link href={`/projects/${next.slug}`} className="link">{next.name}</Link></p>
        </nav>
      </div>
    </article>
  );
}
