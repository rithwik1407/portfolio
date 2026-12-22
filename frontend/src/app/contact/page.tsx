import Link from "next/link";
import { ContactForm } from "@/components/contact/contact-form";
import { CopyEmail } from "@/components/contact/copy-email";
import { PageHeader } from "@/components/ui/page-header";
import { profile } from "@/lib/content";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata("Contact", `Email, LinkedIn and GitHub for ${profile.name}.`, "/contact");

export default function Contact() {
  const { email, github, linkedin } = profile.contact;
  return (
    <>
      <PageHeader title="Contact"><p>{profile.availability}. Based in {profile.location}.</p></PageHeader>
      <div className="shell grid gap-14 lg:grid-cols-[1fr_1.15fr] lg:gap-20">
        <div>
          <h2 className="text-2xl">Email</h2>
          <p className="mt-3"><a href={`mailto:${email}`} className="link font-display text-[clamp(1.15rem,0.9rem+1vw,1.6rem)] break-all">{email}</a></p>
          <p className="mt-3"><CopyEmail email={email} /></p>
          <h2 className="mt-10 text-2xl">Elsewhere</h2>
          <ul className="mt-3 space-y-2 text-lg">
            <li><a className="link" href={linkedin} target="_blank" rel="noreferrer">LinkedIn</a></li>
            <li><a className="link" href={github} target="_blank" rel="noreferrer">GitHub</a></li>
            <li>{profile.resumePdf ? <a className="link" href={profile.resumePdf} download>Download résumé</a> : <Link className="link" href="/resume">Résumé</Link>}</li>
          </ul>
        </div>
        <section aria-labelledby="form-title">
          <h2 id="form-title" className="mb-5 text-2xl">Write a message</h2>
          <ContactForm email={email} />
        </section>
      </div>
    </>
  );
}
