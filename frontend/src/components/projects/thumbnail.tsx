import Image from "next/image";
import type { Project } from "@/lib/schema";

export function Thumbnail({ project, sizes, preload }: { project: Project; sizes: string; preload?: boolean }) {
  return (
    <Image src={project.thumbnail.src} alt={project.thumbnail.alt} width={900} height={600} sizes={sizes} preload={preload}
      className="aspect-[3/2] w-full rounded-[inherit] object-cover" />
  );
}
