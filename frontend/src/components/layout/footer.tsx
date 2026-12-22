import Link from "next/link";
import { profile } from "@/lib/content";
import { navigation } from "@/lib/site";

export function Footer() {
  const { email, github, linkedin } = profile.contact;
  return (
    <footer className="no-print mt-28 border-t border-line py-14 md:mt-40">
      <div className="shell grid gap-10 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <p className="font-display text-2xl">{profile.name}</p>
          <p className="mt-2 max-w-[38ch] text-base text-muted">
            Based in {profile.location}. {profile.availability}.
          </p>
        </div>
        <nav aria-label="Footer">
          <ul className="space-y-1.5 text-base">
            {navigation.map(({ href, label }) => (
              <li key={href}><Link href={href} className="text-muted transition-colors hover:text-text">{label}</Link></li>
            ))}
          </ul>
        </nav>
        <ul className="space-y-1.5 text-base">
          <li><a className="link break-all" href={`mailto:${email}`}>{email}</a></li>
          <li><a className="link" href={github} target="_blank" rel="noreferrer">GitHub</a></li>
          <li><a className="link" href={linkedin} target="_blank" rel="noreferrer">LinkedIn</a></li>
          <li><Link className="link" href="/resume">Résumé</Link></li>
        </ul>
      </div>
    </footer>
  );
}
