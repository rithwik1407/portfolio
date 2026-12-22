import { Placeholder } from "@/components/ui/placeholder";
import { Timeline } from "@/components/ui/timeline";
import { achievements } from "@/lib/content";
import { formatMonth, showPlaceholders } from "@/lib/site";

export function AchievementTimeline({ level, detailed }: { level?: 2 | 3; detailed?: boolean }) {
  return (
    <Timeline
      level={level}
      items={achievements.map((a) => {
        const missing = [!a.date && "date", !a.description && "description", !a.evidenceUrl && "certificate or link"].filter(Boolean);
        return {
          key: a.id,
          when: a.date ? formatMonth(a.date) : showPlaceholders ? "Date to be added" : null,
          title: a.title,
          body: (
            <>
              <p>{a.result}</p>
              {a.description && <p>{a.description}</p>}
              {a.evidenceUrl && <p><a className="link" href={a.evidenceUrl} target="_blank" rel="noreferrer">See the evidence</a></p>}
              {detailed && missing.length > 0 && <Placeholder>{`${missing.join(", ")}.`}</Placeholder>}
            </>
          ),
        };
      })}
    />
  );
}
