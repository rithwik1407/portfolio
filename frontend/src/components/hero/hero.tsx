import { ButtonLink } from "@/components/ui/button";
import { profile, projects } from "@/lib/content";
import { HeroVisual } from "./hero-visual";

export function Hero() {
  return (
    <section className="relative isolate overflow-clip">
      <div aria-hidden className="ambient-grid absolute inset-0 -z-10" />
      <div className="shell grid items-center pt-28 pb-10 lg:min-h-[min(100svh,58rem)] lg:grid-cols-[1.02fr_1fr] lg:pt-24">
        <div className="relative z-10">
          <p className="font-mono text-base text-violet-text">Hello, world. I&apos;m</p>
          <h1 className="mt-4 text-hero leading-[0.98]">{profile.name}.</h1>
          <p className="mt-5 max-w-[22ch] font-display text-[clamp(1.4rem,1.1rem+1.3vw,2.1rem)] leading-tight text-muted">{profile.headline}</p>
          <p className="mt-7 max-w-[46ch] text-lg">{profile.roles.slice(0, -1).join(", ")} and {profile.roles.at(-1)}.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <ButtonLink href="/projects">Explore projects</ButtonLink>
            {profile.resumePdf ? (
              <ButtonLink href={profile.resumePdf} variant="secondary" download>Download résumé</ButtonLink>
            ) : (
              <ButtonLink href="/resume" variant="secondary">View résumé</ButtonLink>
            )}
          </div>
          <p className="mt-8 text-base text-muted">Based in {profile.location}. {profile.availability}.</p>
        </div>
        <div className="mx-auto mt-6 h-[22rem] w-full max-w-xl sm:h-[28rem] lg:mt-0 lg:-mr-24 lg:h-[min(76svh,44rem)] lg:w-[calc(100%+6rem)] lg:max-w-none">
          <HeroVisual projects={projects.map(({ slug, name, category }) => ({ slug, name, category }))} />
        </div>
      </div>
    </section>
  );
}
