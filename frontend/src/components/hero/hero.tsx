import type { ReactNode } from "react";
import { ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { achievements, profile, projects } from "@/lib/content";
import { HeroVisual } from "./hero-visual";
import { Landscape } from "./landscape";
import { RoleTyper } from "./role-typer";
import { TechChips } from "./tech-chips";

/** Counted from the content files, so the figures can't drift from the facts. */
const podiums = achievements.filter((a) => a.category === "Hackathon").length;
const stats: { icon: ReactNode; value: string; label: string }[] = [
  { icon: <Icon name="trophy" />, value: String(podiums), label: "Hackathon podiums" },
  { icon: <Icon name="code" />, value: String(projects.length), label: "Featured projects" },
  ...(profile.education.grade ? [{ icon: <Icon name="degree" />, value: profile.education.grade.replace("GPA ", ""), label: "GPA, CSE-AIML" }] : []),
];

export function Hero() {
  return (
    <section className="hero relative isolate overflow-clip" data-hero>
      <div aria-hidden className="absolute inset-0 -z-10">
        <div className="hero-planet" />
        <div className="hero-stars absolute inset-0" />
        <Landscape />
      </div>
      <div className="mx-auto grid w-[min(100%-2.5rem,92rem)] items-center gap-x-6 pt-28 pb-40 lg:min-h-[min(100svh,60rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.12fr)] lg:pt-24 lg:pb-32 xl:px-10">
        <div className="relative z-10">
          <p className="hero-pill inline-flex items-center gap-2.5 border-violet/60 px-4 py-2 font-medium text-violet-text"><Icon name="code" /> Hello, I&apos;m</p>
          <h1 className="mt-5 text-[clamp(2.7rem,1.4rem+4.6vw,5.1rem)] leading-none font-bold">{profile.name}</h1>
          <RoleTyper roles={profile.roles} />
          <p className="mt-5 max-w-[46ch] text-lg text-text/80">{profile.headline}</p>
          <ul className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 text-[0.98rem]">
            <li className="hero-pill inline-flex items-center gap-2.5 border-violet/45 px-4 py-2"><Icon name="layers" className="text-violet-text" /> Full-stack and AI engineering</li>
            <li className="inline-flex items-center gap-2"><Icon name="pin" className="text-violet-text" /> {profile.location}</li>
          </ul>
          <div className="mt-7 flex flex-wrap gap-4">
            <ButtonLink href="/projects" className="hero-primary px-8! py-4!">Explore projects <Icon name="arrow" /></ButtonLink>
            <ButtonLink href="/ai-studio" variant="secondary" className="border-violet/70! px-7! py-4!"><Icon name="spark" className="text-violet-text" /> Talk to my AI twin</ButtonLink>
          </div>
          <ul className="mt-10 grid grid-cols-3 sm:flex">
            {stats.map((s) => (
              <li key={s.label} className="flex flex-col items-start gap-1.5 border-line px-3 first:pl-0 not-last:border-r last:pr-0 sm:flex-row sm:items-center sm:gap-2.5 sm:px-4">
                <span className="text-[1.75rem] text-violet-text">{s.icon}</span>
                <span>
                  <span className="block font-display text-2xl leading-tight font-semibold">{s.value} </span>
                  <span className="block text-[0.8rem] leading-snug text-muted">{s.label}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="relative mx-auto mt-10 aspect-[1.12] w-[calc(100%+1.5rem)] max-w-[46rem] -translate-x-3 lg:mt-0 lg:w-full lg:max-w-none lg:translate-x-0">
          <HeroVisual name={profile.name} projects={projects.map(({ slug, name, category }) => ({ slug, name, category }))} />
          <TechChips />
        </div>
      </div>
    </section>
  );
}
