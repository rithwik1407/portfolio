import Link from "next/link";
import { PageHeader } from "@/components/ui/page-header";
import { Placeholder } from "@/components/ui/placeholder";
import { Section } from "@/components/ui/section";
import { Timeline } from "@/components/ui/timeline";
import { profile } from "@/lib/content";
import { pageMetadata } from "@/lib/metadata";
import { formatMonth } from "@/lib/site";

export const metadata = pageMetadata("About", `Background, education and technical journey of ${profile.name}.`, "/about");

export default function About() {
  const { degree, institution, years, field } = profile.education;
  const supplied = [degree, institution, years].filter(Boolean);
  return (
    <>
      <PageHeader title="About me">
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
        <h3 className="max-w-[34ch] text-2xl">{field}</h3>
        {supplied.length > 0 && <p className="mt-3 text-muted">{supplied.join(", ")}</p>}
        {supplied.length < 3 && (
          <div className="mt-5"><Placeholder>{`${[!degree && "degree", !institution && "institution", !years && "years"].filter(Boolean).join(", ")}.`}</Placeholder></div>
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
