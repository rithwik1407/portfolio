import { ProjectShowcase } from "@/components/projects/project-showcase";
import { PageHeader } from "@/components/ui/page-header";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata("Projects", "AI systems and full-stack applications, with architecture, challenges and source code.", "/projects");

export default function Projects() {
  return (
    <>
      <PageHeader title="Projects">
        <p>Each page covers the problem, the solution, how the parts fit together and what was hard. The architecture diagrams are interactive.</p>
      </PageHeader>
      <div className="shell"><ProjectShowcase headingLevel={2} /></div>
    </>
  );
}
