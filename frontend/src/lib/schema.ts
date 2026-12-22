import { z } from "zod";

/** Mirrors backend/app/portfolio/schema.py. `null` means the owner has not supplied that fact yet. */
const titled = z.strictObject({ title: z.string(), detail: z.string() });
const kind = z.enum(["frontend", "backend", "ai", "database", "external"]);
const image = z.strictObject({ src: z.string(), alt: z.string(), illustrative: z.boolean().optional() });

const architecture = z.strictObject({
  nodes: z.array(
    z.strictObject({
      id: z.string(), label: z.string(), kind, tech: z.string(), description: z.string(), col: z.int(), row: z.int(),
    }),
  ),
  edges: z.array(z.strictObject({ id: z.string(), from: z.string(), to: z.string(), label: z.string() })),
  flows: z.array(
    z.strictObject({
      name: z.string(),
      steps: z.array(z.strictObject({ title: z.string(), detail: z.string(), edges: z.array(z.string()) })),
    }),
  ),
});

export const projectSchema = z.strictObject({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  order: z.int(),
  name: z.string(),
  category: z.string(),
  summary: z.string(),
  status: z.strictObject({ label: z.string(), detail: z.string() }).nullable(),
  repoUrl: z.url().nullable(),
  demoUrl: z.url().nullable(),
  thumbnail: image,
  screenshots: z.array(image),
  overview: z.string().nullable(),
  problem: z.string().nullable(),
  solution: z.string().nullable(),
  contribution: z.string().nullable(),
  team: z.string().nullable(),
  technologies: z.array(z.strictObject({ name: z.string(), group: kind })),
  features: z.array(titled),
  challenges: z.array(titled),
  architecture: architecture.nullable(),
  source: z.string(),
});

export const profileSchema = z.strictObject({
  name: z.string(),
  headline: z.string(),
  roles: z.array(z.string()),
  location: z.string(),
  availability: z.string(),
  intro: z.string(),
  bio: z.string(),
  about: z.array(z.string()),
  focus: z.array(titled),
  education: z.strictObject({
    field: z.string(), degree: z.string().nullable(), institution: z.string().nullable(), years: z.string().nullable(),
    grade: z.string().nullable(),
    earlier: z.array(z.strictObject({ level: z.string(), institution: z.string(), years: z.string(), grade: z.string() })),
  }),
  journey: z.array(
    z.strictObject({
      date: z.string().regex(/^\d{4}-\d{2}$/), title: z.string(), detail: z.string(), project: z.string().optional(),
    }),
  ),
  interests: z.array(z.string()),
  contact: z.strictObject({ email: z.email(), github: z.url(), linkedin: z.url() }),
  resumePdf: z.string().startsWith("/").nullable(),
});

export const skillsSchema = z.strictObject({
  categories: z.array(
    z.strictObject({ id: z.string(), name: z.string(), summary: z.string(), skills: z.array(z.string()) }),
  ),
});

export const achievementsSchema = z.strictObject({
  achievements: z.array(
    z.strictObject({
      id: z.string(), title: z.string(), result: z.string(), category: z.string(), date: z.string().nullable(),
      description: z.string().nullable(), evidenceUrl: z.url().nullable(),
    }),
  ),
  certifications: z.array(
    z.strictObject({ name: z.string(), issuer: z.string(), status: z.enum(["Completed", "In progress"]).nullable() }),
  ),
});

export const experienceSchema = z.strictObject({
  experiences: z.array(
    z.strictObject({
      id: z.string(), role: z.string(), organization: z.string(), kind: z.enum(["job", "internship", "placement", "volunteer"]),
      start: z.string().nullable(), end: z.string().nullable(), location: z.string().nullable().optional(),
      summary: z.string(), highlights: z.array(z.string()).optional(),
    }),
  ),
});

export type Project = z.infer<typeof projectSchema>;
export type Architecture = z.infer<typeof architecture>;
export type NodeKind = z.infer<typeof kind>;
export type Achievement = z.infer<typeof achievementsSchema>["achievements"][number];
export type Experience = z.infer<typeof experienceSchema>["experiences"][number];
