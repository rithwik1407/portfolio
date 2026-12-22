import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { projects, skillCategories } from "@/lib/content";
import { projectSchema } from "@/lib/schema";

describe("content", () => {
  it("shows exactly the four chosen projects", () => {
    expect(projects.map((p) => p.slug)).toEqual(["squadsync", "kubernetes-ids", "morning-pulse-ai", "neurofs"]);
  });

  it.each(projects.map((p) => [p.name, p] as const))("%s has valid images and diagram references", (_, p) => {
    for (const image of [p.thumbnail, ...p.screenshots]) expect(existsSync(`public${image.src}`), image.src).toBe(true);
    const nodes = new Set(p.architecture?.nodes.map((n) => n.id));
    const edges = new Set(p.architecture?.edges.map((e) => e.id));
    p.architecture?.edges.forEach((e) => expect(nodes.has(e.from) && nodes.has(e.to), e.id).toBe(true));
    p.architecture?.flows.forEach((f) => f.steps.forEach((s) => s.edges.forEach((e) => expect(edges.has(e), e).toBe(true))));
    const cells = p.architecture?.nodes.map((n) => `${n.col},${n.row}`) ?? [];
    expect(new Set(cells).size, "two components share a position").toBe(cells.length);
  });

  it("links a skill only to projects that list it", () => {
    const skill = (name: string) => skillCategories.flatMap((c) => c.skills).find((s) => s.name === name)?.projects.map((p) => p.slug);
    expect(skill("Express")).toEqual(["squadsync"]);
    expect(skill("Java")).toEqual([]);
  });

  it("rejects unknown fields and bad links", () => {
    expect(projectSchema.safeParse({ ...projects[0], extra: 1 }).success).toBe(false);
    expect(projectSchema.safeParse({ ...projects[0], repoUrl: "not a link" }).success).toBe(false);
  });
});
