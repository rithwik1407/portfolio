/**
 * The site's data, validated when the module loads, so a broken content file fails the build.
 * Import this from server components only: it would pull every project into the browser bundle.
 */
import achievementsJson from "@content/achievements.json";
import experienceJson from "@content/experience.json";
import interviewJson from "@content/interview.json";
import profileJson from "@content/profile.json";
import kubernetesIds from "@content/projects/kubernetes-ids.json";
import morningPulse from "@content/projects/morning-pulse-ai.json";
import neurofs from "@content/projects/neurofs.json";
import squadsync from "@content/projects/squadsync.json";
import skillsJson from "@content/skills.json";
import { achievementsSchema, experienceSchema, profileSchema, projectSchema, skillsSchema } from "./schema";

export const profile = profileSchema.parse(profileJson);
export const projects = [squadsync, kubernetesIds, morningPulse, neurofs]
  .map((p) => projectSchema.parse(p))
  .sort((a, b) => a.order - b.order);
export const { achievements, certifications } = achievementsSchema.parse(achievementsJson);
export const experiences = experienceSchema.parse(experienceJson).experiences;
export const interviewTopics = interviewJson.topics.map(({ id, name }) => ({ id, name }));

const usesSkill = (technology: string, skill: string) =>
  ` ${technology.toLowerCase()} `.includes(` ${skill.toLowerCase()} `);

/** Skills with the projects that list them, so every claim on the page points at evidence. */
export const skillCategories = skillsSchema.parse(skillsJson).categories.map((category) => ({
  ...category,
  skills: category.skills.map((name) => ({
    name,
    projects: projects
      .filter((p) => p.technologies.some((t) => usesSkill(t.name, name)))
      .map(({ slug, name: title }) => ({ slug, name: title })),
  })),
}));

/** One line for the main degree, without the parts that are missing. */
export const degreeLine = [profile.education.institution, profile.education.years, profile.education.grade].filter(Boolean).join(", ");

export const getProject = (slug: string) => projects.find((p) => p.slug === slug);
export const firstName = profile.name.split(" ").at(-1) ?? profile.name;

/** Projects with a written overview. The rest show marked placeholders until details arrive. */
export const isDocumented = (p: (typeof projects)[number]) => p.overview !== null;
