import { achievements, degreeLine, experiences, profile } from "@/lib/content";

export function AboutPanel() {
  const placement = experiences.find((x) => x.kind === "placement");
  return (
    <div className="glass rounded-3xl p-7 md:p-9">
      <h3 className="text-xl">Education</h3>
      <p className="mt-2 text-base text-muted">{[profile.education.degree, profile.education.field.split(" (")[0], degreeLine].filter(Boolean).join(", ")}</p>
      {placement && (
        <>
          <h3 className="mt-7 text-xl">Placement</h3>
          <p className="mt-2 text-base text-muted">{placement.role}, {placement.organization}</p>
        </>
      )}
      <h3 className="mt-7 text-xl">Engineering interests</h3>
      <p className="mt-2 text-base text-muted">{profile.interests.join(", ")}</p>
      <h3 className="mt-7 text-xl">Selected accomplishments</h3>
      <ul className="mt-2 space-y-1.5 text-base text-muted">
        {achievements.map((a) => <li key={a.id}><span className="text-text">{a.title}</span>, {a.result.toLowerCase()}</li>)}
      </ul>
    </div>
  );
}
