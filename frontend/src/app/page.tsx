import Image from "next/image";
import Link from "next/link";
import { Hero } from "@/components/hero/hero";
import { AboutPanel } from "@/components/home/about-panel";
import { AchievementTimeline } from "@/components/home/achievement-timeline";
import { Skills } from "@/components/home/skills";
import { ProjectShowcase } from "@/components/projects/project-showcase";
import { ButtonLink } from "@/components/ui/button";
import { Reveal } from "@/components/ui/reveal";
import { Section } from "@/components/ui/section";
import { profile, skillCategories } from "@/lib/content";
import { siteUrl } from "@/lib/site";

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: profile.name,
  url: siteUrl,
  jobTitle: profile.roles[0],
  description: profile.bio,
  address: { "@type": "PostalAddress", addressCountry: profile.location },
  sameAs: [profile.contact.github, profile.contact.linkedin],
};

export default function Home() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <Hero />

      <section aria-labelledby="about-title" className="shell grid gap-12 pt-20 md:pt-28 lg:grid-cols-[1.25fr_1fr] lg:gap-20">
        <div>
          <h2 id="about-title" className="max-w-[20ch] text-section">About me</h2>
          <p className="mt-7 max-w-[58ch] text-lg text-muted">{profile.intro}</p>
          <p className="mt-5 max-w-[58ch] text-lg text-muted">{profile.about[1]}</p>
          <p className="mt-7"><Link href="/about" className="link">More about me</Link></p>
        </div>
        <Reveal><AboutPanel /></Reveal>
      </section>

      <Section id="projects" title="Projects" action={<Link href="/projects" className="link">See all projects</Link>}>
        <ProjectShowcase />
      </Section>

      <Section id="skills" title="Skills, and where I've used them">
        <Skills categories={skillCategories} />
      </Section>

      <section aria-labelledby="studio-title" className="shell pt-28 md:pt-40">
        <Reveal className="grid items-center gap-10 overflow-clip rounded-[2rem] border border-line bg-surface p-7 md:p-12 lg:grid-cols-2 lg:gap-14">
          <div>
            <h2 id="studio-title" className="text-section">Ask my portfolio</h2>
            <p className="mt-5 max-w-[50ch] text-lg text-muted">
              DevVerse Intelligence is a small team of agents that answers from verified portfolio data and shows its sources.
              You can also trace a project&apos;s architecture or practise an interview.
            </p>
            <ButtonLink href="/ai-studio" className="mt-8">Open AI Studio</ButtonLink>
          </div>
          <Image src="/images/project-card-agent-network.svg" alt="Illustration of an orchestrator connected to profile, project, retrieval and tool agents" width={900} height={600} sizes="(min-width: 64rem) 34rem, 100vw" className="w-full rounded-3xl" />
        </Reveal>
      </section>

      <Section id="achievements" title="Achievements" action={<Link href="/achievements" className="link">See details</Link>}>
        <AchievementTimeline />
      </Section>

      <section aria-labelledby="contact-title" className="shell pt-28 md:pt-40">
        <h2 id="contact-title" className="max-w-[14ch] text-hero">Let&apos;s build something</h2>
        <p className="mt-6 max-w-[48ch] text-lg text-muted">{profile.availability}. Email is the quickest way to reach me.</p>
        <div className="mt-9 flex flex-wrap gap-3">
          <ButtonLink href="/contact">Contact me</ButtonLink>
          <ButtonLink href={profile.contact.linkedin} variant="secondary">LinkedIn</ButtonLink>
          <ButtonLink href={profile.contact.github} variant="secondary">GitHub</ButtonLink>
        </div>
      </section>
    </>
  );
}
