import { Suspense } from "react";
import { Studio } from "@/components/assistant/studio";
import { PageHeader } from "@/components/ui/page-header";
import { interviewTopics, projects } from "@/lib/content";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata("AI Studio", "Ask an AI assistant about verified portfolio data, explore project architectures and practise interview questions.", "/ai-studio");

export default function AiStudio() {
  const explorable = projects.flatMap(({ slug, name, architecture }) => (architecture ? [{ slug, name, architecture }] : []));
  return (
    <>
      <PageHeader title="AI Studio"><p>A supervisor sends each question to the fewest specialists that can answer it. Every answer is checked against the portfolio before you see it.</p></PageHeader>
      <div className="shell"><Suspense fallback={<div className="h-[40rem]" />}><Studio projects={explorable} topics={interviewTopics} /></Suspense></div>
    </>
  );
}
