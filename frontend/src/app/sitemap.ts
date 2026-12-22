import type { MetadataRoute } from "next";
import { projects } from "@/lib/content";
import { navigation, siteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return [...navigation.map((n) => n.href), "/resume", ...projects.map((p) => `/projects/${p.slug}`)].map((path) => ({
    url: `${siteUrl}${path === "/" ? "" : path}`,
  }));
}
