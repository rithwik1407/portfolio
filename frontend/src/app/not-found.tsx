import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <PageHeader title="Page not found">
      <p>This address doesn&apos;t match any page. The projects are a good place to start.</p>
      <p className="mt-8 flex flex-wrap gap-3 text-text"><ButtonLink href="/projects">Explore projects</ButtonLink><ButtonLink href="/" variant="secondary">Go home</ButtonLink></p>
    </PageHeader>
  );
}
