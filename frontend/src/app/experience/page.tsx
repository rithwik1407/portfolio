import Link from "next/link";
import { PageHeader } from "@/components/ui/page-header";
import { Timeline } from "@/components/ui/timeline";
import { experiences, profile } from "@/lib/content";
import { pageMetadata } from "@/lib/metadata";
import type { Experience } from "@/lib/schema";
import { formatMonth } from "@/lib/site";

export const metadata = pageMetadata("Experience", `Experience and volunteering of ${profile.name}.`, "/experience");

const GROUPS: { kind: Experience["kind"]; title: string }[] = [
  { kind: "job", title: "Professional experience" },
  { kind: "internship", title: "Internships" },
  { kind: "placement", title: "Placement" },
  { kind: "volunteer", title: "Volunteering" },
];

const period = ({ start, end }: Experience) => (start ? `${formatMonth(start)} to ${end ? formatMonth(end) : "now"}` : null);

export default function ExperiencePage() {
  return (
    <>
      <PageHeader title="Experience">
        <p>
          My projects are the best record of what I can build. Next to them are my placement and the volunteering I do at college.{" "}
          <Link href="/projects" className="link">See the projects</Link>
        </p>
      </PageHeader>
      {GROUPS.map(({ kind, title }) => {
        const items = experiences.filter((x) => x.kind === kind);
        return items.length > 0 && (
          <section key={kind} aria-labelledby={kind} className="shell border-t border-line py-14">
            <h2 id={kind} className="mb-10 text-3xl">{title}</h2>
            <Timeline items={items.map((x) => ({
              key: x.id,
              when: period(x),
              title: `${x.role}, ${x.organization}`,
              body: <><p>{x.summary}</p>{x.highlights?.length ? <ul className="list-disc space-y-1 pl-5">{x.highlights.map((h) => <li key={h}>{h}</li>)}</ul> : null}</>,
            }))} />
          </section>
        );
      })}
    </>
  );
}
