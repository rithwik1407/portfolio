"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

const MINIMUM = 190; // the jump is visible for at least this long
const FADE = 230;
const PATIENCE = 2500; // give up if a page never arrives
const EVENT = "bitfolio-warp";

/** Starts the jump for navigation that doesn't come from a link, such as the command bar. */
export const startWarp = () => dispatchEvent(new Event(EVENT));

/** A short jump through space between pages. The next page loads underneath it, so it never adds waiting time. */
export function Warp() {
  const path = usePathname();
  const canvas = useRef<HTMLCanvasElement>(null);
  const arrive = useRef<() => void>(() => {});

  useEffect(() => arrive.current(), [path]);

  useEffect(() => {
    const el = canvas.current;
    const c = el?.getContext("2d");
    if (!el || !c) return;
    let [frame, startedAt, leavingAt, x, y] = [0, 0, 0, 0, 0];
    let stars: { angle: number; distance: number; speed: number; colour: string }[] = [];

    const draw = (now: number) => {
      const age = now - startedAt;
      if (!leavingAt && age > PATIENCE) leavingAt = now;
      const left = leavingAt ? Math.min(1, Math.max(0, (now - leavingAt) / FADE)) : 0;
      if (left >= 1) {
        frame = 0;
        el.style.visibility = "hidden";
        return;
      }
      el.style.opacity = String(Math.min(1, age / 110) * (1 - left));
      c.clearRect(0, 0, innerWidth, innerHeight);
      const reach = Math.hypot(innerWidth, innerHeight);
      const speed = Math.min(1, age / 160);
      for (const s of stars) {
        s.distance = (s.distance + s.speed * speed * 0.045) % 1;
        const from = s.distance ** 2 * reach;
        const to = from + (12 + 210 * speed) * s.distance;
        c.strokeStyle = s.colour;
        c.globalAlpha = Math.min(1, s.distance * 2);
        c.lineWidth = 0.8 + s.distance * 2.2;
        c.beginPath();
        c.moveTo(x + Math.cos(s.angle) * from, y + Math.sin(s.angle) * from);
        c.lineTo(x + Math.cos(s.angle) * to, y + Math.sin(s.angle) * to);
        c.stroke();
      }
      c.globalAlpha = 1;
      frame = requestAnimationFrame(draw);
    };
    const start = (fromX = innerWidth / 2, fromY = innerHeight / 2) => {
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const ratio = Math.min(2, devicePixelRatio || 1);
      el.width = innerWidth * ratio;
      el.height = innerHeight * ratio;
      c.setTransform(ratio, 0, 0, ratio, 0, 0);
      const colours = ["#8b5cf6", "#22d3ee", "#c084fc", "#60a5fa"];
      stars = Array.from({ length: 170 }, (_, i) => ({ angle: Math.random() * Math.PI * 2, distance: Math.random(), speed: 0.5 + Math.random(), colour: colours[i % 4]! }));
      [startedAt, leavingAt, x, y] = [performance.now(), 0, fromX, fromY];
      el.style.opacity = "0";
      el.style.visibility = "visible";
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    };
    arrive.current = () => {
      if (frame && !leavingAt) leavingAt = Math.max(performance.now(), startedAt + MINIMUM);
    };

    const onClick = (e: MouseEvent) => {
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !(e.target instanceof Element)) return;
      const link = e.target.closest<HTMLAnchorElement>("a[href]");
      if (!link || link.target || link.hasAttribute("download") || link.origin !== location.origin || link.pathname === location.pathname) return;
      if (e.detail) start(e.clientX, e.clientY);
      else start(); // keyboard
    };
    const onRequest = () => start();
    document.addEventListener("click", onClick, true);
    addEventListener(EVENT, onRequest);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("click", onClick, true);
      removeEventListener(EVENT, onRequest);
    };
  }, []);

  return <canvas ref={canvas} aria-hidden data-warp className="no-print pointer-events-none invisible fixed inset-0 z-[70] size-full bg-bg/90" />;
}
