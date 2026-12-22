import { AchievementTimeline } from "@/components/home/achievement-timeline";
import { PageHeader } from "@/components/ui/page-header";
import { certifications, profile } from "@/lib/content";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata("Achievements", `Hackathons, coding achievements and certifications of ${profile.name}.`, "/achievements");

export default function Achievements() {
  return (
    <>
      <PageHeader title="Achievements"><p>Hackathons, coding rounds and certifications.</p></PageHeader>
      <div className="shell"><AchievementTimeline level={2} detailed /></div>
      {certifications.length > 0 && (
        <section aria-labelledby="certifications" className="shell mt-24">
          <h2 id="certifications" className="text-section">Certifications</h2>
          <dl className="mt-10 max-w-3xl border-t border-line">
            {certifications.map((c) => (
              <div key={c.name} className="grid gap-x-8 gap-y-1 border-b border-line py-4 sm:grid-cols-[1fr_1fr_7rem]">
                <dt className="font-display text-xl">{c.name}</dt>
                <dd className="text-muted">{c.issuer}</dd>
                <dd className="text-muted">{c.status}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
    </>
  );
}
