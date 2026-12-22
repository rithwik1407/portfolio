// Lists every fact in /content that is still empty: npm run content:check
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const root = path.join(import.meta.dirname, "../../content");
const files = ["profile.json", "achievements.json", "experience.json", ...readdirSync(path.join(root, "projects")).map((f) => `projects/${f}`)];
const optional = new Set(["demoUrl", "team", "start", "end", "location", "status"]);
let count = 0;
const walk = (value, trail, file) => {
  const key = trail.at(-1);
  if (value === null ? !optional.has(key) : Array.isArray(value) && value.length === 0 && !["screenshots", "highlights"].includes(key)) {
    console.log(`${file}: ${trail.join(".")}`);
    count += 1;
  } else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) walk(v, [...trail, value[k]?.title ?? k], file);
};
for (const file of files) walk(JSON.parse(readFileSync(path.join(root, file), "utf8")), [], file);
console.log(count ? `\n${count} facts to add` : "Nothing missing");
