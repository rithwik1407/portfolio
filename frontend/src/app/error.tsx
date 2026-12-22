"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <PageHeader title="This page didn't load">
      <p>Something failed while showing this page. Try again, or use the menu to go elsewhere.</p>
      <Button className="mt-8" onClick={() => retry()}>Try again</Button>
    </PageHeader>
  );
}
