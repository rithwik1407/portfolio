import { AchievementTimeline } from "@/components/home/achievement-timeline";
import { PageHeader } from "@/components/ui/page-header";
import { profile } from "@/lib/content";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata("Achievements", `Hackathons and coding achievements of ${profile.name}.`, "/achievements");

export default function Achievements() {
  return (
    <>
      <PageHeader title="Achievements"><p>Hackathons and coding achievements.</p></PageHeader>
      <div className="shell"><AchievementTimeline level={2} detailed /></div>
    </>
  );
}
