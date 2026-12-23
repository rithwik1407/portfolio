import Image from "next/image";
import Link from "next/link";
import { PageHeader } from "@/components/ui/page-header";
import { Placeholder } from "@/components/ui/placeholder";
import { Section } from "@/components/ui/section";
import { Timeline } from "@/components/ui/timeline";
import { degreeLine, profile } from "@/lib/content";
import { pageMetadata } from "@/lib/metadata";
import { formatMonth } from "@/lib/site";

export const metadata = pageMetadata("About", `Background, education and technical journey of ${profile.name}.`, "/about");

export default function About() {
  const { degree, institution, years, field, earlier } = profile.education;
  const missing = [!degree && "degree", !institution && "institution", !years && "years"].filter(Boolean);
  return (
    <>
      <PageHeader
        title="About me"
        aside={<Image src="/images/rithwik-portrait.webp" alt={`${profile.name}, smiling`} width={880} height={1100} quality={90} sizes="(min-width: 64rem) 26rem, 90vw" className="w-full max-w-sm rounded-3xl border border-violet/40 shadow-[0_0_70px_var(--glow)] lg:justify-self-end" />}
      >
        {profile.about.map((p) => <p key={p} className="mt-4 first:mt-0">{p}</p>)}
      </PageHeader>
      <div className="shell grid gap-10 border-t border-line pt-12 md:grid-cols-3">
        {profile.focus.map((f) => (
          <div key={f.title}>
            <h2 className="text-2xl">{f.title}</h2>
            <p className="mt-3 text-muted">{f.detail}</p>
          </div>
        ))}
      </div>
      <Section id="education" title="Education">
        <h3 className="max-w-[34ch] text-2xl">{degree ? `${degree}, ${field}` : field}</h3>
        {degreeLine && <p className="mt-3 text-muted">{degreeLine}</p>}
        {missing.length > 0 && <div className="mt-5"><Placeholder>{`${missing.join(", ")}.`}</Placeholder></div>}
        {earlier.length > 0 && (
          <dl className="mt-10 max-w-3xl border-t border-line">
            {earlier.map((s) => (
              <div key={s.level} className="grid gap-x-8 gap-y-1 border-b border-line py-4 sm:grid-cols-[12rem_1fr]">
                <dt className="font-display text-xl">{s.level}</dt>
                <dd className="text-muted">{s.institution}, {s.years}, {s.grade}</dd>
              </div>
            ))}
          </dl>
        )}
      </Section>
      <Section id="journey" title="Technical journey">
        <Timeline
          items={profile.journey.map((j) => ({
            key: `${j.date}-${j.title}`,
            when: formatMonth(j.date),
            title: j.title,
            body: <><p>{j.detail}</p>{j.project && <p><Link className="link" href={`/projects/${j.project}`}>Read about the project</Link></p>}</>,
          }))}
        />
      </Section>
      <Section id="interests" title="Interests">
        <ul className="flex flex-wrap gap-x-10 gap-y-3 font-display text-2xl text-muted md:text-3xl">
          {profile.interests.map((i) => <li key={i}>{i}</li>)}
        </ul>
      </Section>
    </>
  );
}
