import { PrintButton } from "@/components/ui/print-button";
import { achievements, certifications, degreeLine, experiences, isDocumented, profile, projects, skillCategories } from "@/lib/content";
import { pageMetadata } from "@/lib/metadata";
import { formatMonth } from "@/lib/site";

export const metadata = pageMetadata("Résumé", `Printable résumé of ${profile.name}.`, "/resume");

const heading = "mt-9 mb-3 border-b border-line pb-1.5 text-xl";

export default function Resume() {
  const { email, github, linkedin } = profile.contact;
  const { degree, field, earlier } = profile.education;
  return (
    <div className="shell max-w-3xl pt-32 text-base print:pt-0">
      <div className="flex flex-wrap items-start justify-between gap-5">
        <div>
          <h1 className="text-4xl">{profile.name}</h1>
          <p className="mt-2 text-muted">{profile.roles.join(", ")}</p>
        </div>
        <PrintButton />
      </div>
      <p className="mt-4 flex flex-wrap gap-x-5 text-muted">
        <a className="link break-all" href={`mailto:${email}`}>{email}</a>
        <a className="link" href={github}>{github.replace("https://", "")}</a>
        <a className="link" href={linkedin}>{linkedin.replace("https://www.", "")}</a>
      </p>
      <p className="mt-5">{profile.intro}</p>
      <h2 className={heading}>Education</h2>
      <p>{degree ? `${degree}, ${field}` : field}</p>
      {degreeLine && <p className="text-muted">{degreeLine}</p>}
      {earlier.map((s) => <p key={s.level} className="mt-2">{s.level}: <span className="text-muted">{s.institution}, {s.years}, {s.grade}</span></p>)}
      {experiences.length > 0 && (
        <>
          <h2 className={heading}>Experience</h2>
          {experiences.map((x) => (
            <div key={x.id} className="mb-4"><h3 className="font-sans font-semibold">{x.role}, {x.organization}</h3>{x.start && <p className="text-muted">{formatMonth(x.start)} to {x.end ? formatMonth(x.end) : "now"}</p>}<p>{x.summary}</p></div>
          ))}
        </>
      )}
      <h2 className={heading}>Projects</h2>
      {projects.filter(isDocumented).map((p) => (
        <div key={p.slug} className="mb-4 break-inside-avoid">
          <h3 className="font-sans font-semibold tracking-normal">{p.name}</h3>
          <p>{p.summary}</p>
          <p className="text-muted">{p.technologies.map((t) => t.name).join(", ")}</p>
          {p.repoUrl && <p><a className="link break-all" href={p.repoUrl}>{p.repoUrl.replace("https://", "")}</a></p>}
        </div>
      ))}
      <h2 className={heading}>Skills</h2>
      <dl className="space-y-1">
        {skillCategories.map((c) => <div key={c.id} className="flex flex-wrap gap-x-3"><dt className="w-32 font-semibold">{c.name}</dt><dd>{c.skills.map((s) => s.name).join(", ")}</dd></div>)}
      </dl>
      <h2 className={heading}>Achievements</h2>
      <ul>{achievements.map((a) => <li key={a.id}>{a.title}: {a.result}{a.date && !a.title.includes(a.date) ? ` (${formatMonth(a.date)})` : ""}</li>)}</ul>
      <h2 className={heading}>Certifications</h2>
      <ul>{certifications.map((c) => <li key={c.name}>{c.name}, {c.issuer}{c.status && ` (${c.status.toLowerCase()})`}</li>)}</ul>
    </div>
  );
}
