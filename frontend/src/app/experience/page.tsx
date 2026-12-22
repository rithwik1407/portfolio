import Link from "next/link";
import { PageHeader } from "@/components/ui/page-header";
import { Placeholder } from "@/components/ui/placeholder";
import { Timeline } from "@/components/ui/timeline";
import { experiences, profile } from "@/lib/content";
import { pageMetadata } from "@/lib/metadata";
import type { Experience } from "@/lib/schema";
import { formatMonth, showPlaceholders } from "@/lib/site";

export const metadata = pageMetadata("Experience", `Professional experience and internships of ${profile.name}.`, "/experience");

function Group({ id, title, items, placeholder }: { id: string; title: string; items: Experience[]; placeholder: string }) {
  if (items.length === 0 && !showPlaceholders) return null;
  return (
    <section aria-labelledby={id} className="shell border-t border-line py-14">
      <h2 id={id} className="mb-8 text-3xl">{title}</h2>
      {items.length === 0 ? (
        <Placeholder>{placeholder}</Placeholder>
      ) : (
        <Timeline items={items.map((x) => ({
          key: x.id,
          when: `${formatMonth(x.start)} to ${x.end ? formatMonth(x.end) : "now"}`,
          title: `${x.role}, ${x.organization}`,
          body: <><p>{x.summary}</p>{x.highlights?.length ? <ul className="list-disc space-y-1 pl-5">{x.highlights.map((h) => <li key={h}>{h}</li>)}</ul> : null}</>,
        }))} />
      )}
    </section>
  );
}

export default function ExperiencePage() {
  return (
    <>
      <PageHeader title="Experience">
        <p>
          {experiences.length > 0 ? "Roles and internships, newest first." : "My project work is the best record of what I can do right now."}{" "}
          <Link href="/projects" className="link">See the projects</Link>
        </p>
      </PageHeader>
      <Group id="roles" title="Professional experience" items={experiences.filter((x) => x.kind === "job")} placeholder="roles with organisation, dates and responsibilities, or remove this section." />
      <Group id="internships" title="Internships" items={experiences.filter((x) => x.kind === "internship")} placeholder="internships with organisation, dates and what was delivered." />
    </>
  );
}
