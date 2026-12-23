"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import { readEnvironment, shouldRender3D } from "./capability";
import type { Orbiter } from "./scene/scene";

const Scene = dynamic(() => import("./scene/scene"), { ssr: false });

/** Shows a still of the scene at once, then swaps in the live scene when the browser is idle and able. */
export function HeroVisual({ name, projects }: { name: string; projects: Orbiter[] }) {
  const [enabled, setEnabled] = useState(false);
  const [ready, setReady] = useState(false);
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    let cancel = () => {};
    const start = () => {
      const run = () => shouldRender3D(readEnvironment()) && setEnabled(true);
      if ("requestIdleCallback" in window) {
        const id = requestIdleCallback(run, { timeout: 2000 });
        cancel = () => cancelIdleCallback(id);
      } else {
        const id = setTimeout(run, 300);
        cancel = () => clearTimeout(id);
      }
    };
    if (document.readyState === "complete") start();
    else addEventListener("load", start, { once: true });
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const onMotion = () => motion.matches && setEnabled(false);
    motion.addEventListener("change", onMotion);
    return () => {
      cancel();
      removeEventListener("load", start);
      motion.removeEventListener("change", onMotion);
    };
  }, []);

  const onReady = useCallback(() => setReady(true), []);
  const onLost = useCallback(() => {
    setEnabled(false);
    setReady(false);
  }, []);
  const live = enabled && ready;
  const current = projects.find((p) => p.slug === active);

  return (
    <div className="relative size-full" data-scene={live ? "live" : "static"}>
      <Image
        src="/images/hero-portrait.webp"
        alt={`Portrait of ${name} inside a glowing glass panel`}
        fill
        preload
        quality={90}
        sizes="(min-width: 64rem) 55vw, 100vw"
        className={`object-contain transition-opacity duration-700 ${live ? "opacity-0" : "opacity-100"}`}
      />
      {enabled && (
        <ErrorBoundary fallback={null}>
          <div aria-hidden className={`absolute inset-0 transition-opacity duration-1000 ${ready ? "opacity-100" : "opacity-0"}`}>
            <Scene projects={projects} active={active} onActive={setActive} onReady={onReady} onLost={onLost} />
          </div>
        </ErrorBoundary>
      )}
      {live && (
        <p aria-hidden className="pointer-events-none absolute inset-x-0 top-full text-center text-meta text-muted">
          {current ? (
            <Link tabIndex={-1} href={`/projects/${current.slug}`} className="glass inline-block rounded-full px-4 py-1.5 text-text">
              {current.name}: {current.category}
            </Link>
          ) : (
            <span className="inline-block px-4 py-1.5">Each orbiting point is a project</span>
          )}
        </p>
      )}
    </div>
  );
}
