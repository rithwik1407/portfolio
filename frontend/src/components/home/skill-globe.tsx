"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { onStage } from "@/lib/on-stage";
import { facing, onSphere, rotate, type Vector } from "@/lib/sphere";
import type { SkillCategory } from "./skills";

const START = { yaw: 0.4, pitch: 0.28 };
const SPIN = 0.22; // radians per second

/** Where a label sits, as CSS. Rounded, so the server and the browser agree. */
function place(point: Vector, yaw: number, pitch: number) {
  const [x, y, z] = rotate(point, yaw, pitch);
  const near = (z + 1) / 2;
  return {
    // cqw is a share of the globe's width. Moving with transform alone spares the browser a new layout every frame.
    transform: `translate(calc(${(x * 40).toFixed(2)}cqw - 50%), calc(${(y * 42).toFixed(2)}cqw - 50%)) scale(${(0.66 + near * 0.46).toFixed(3)})`,
    opacity: (0.16 + near ** 1.6 * 0.84).toFixed(3),
    zIndex: String(Math.round(near * 100)),
  };
}

/**
 * Skills on a globe that visitors can spin. It repeats what the list beside it says, so it is hidden from screen
 * readers and the Tab key, and the list stays the complete version.
 */
export function SkillGlobe({ categories, category, skill, onPick }: {
  categories: SkillCategory[]; category: string; skill: string | null; onPick: (category: string, skill: string) => void;
}) {
  const items = useMemo(() => {
    const all = categories.flatMap((c) => c.skills.map((s) => ({ name: s.name, category: c.id })));
    return all.map((item, i) => ({ ...item, point: onSphere(all.length)[i]! }));
  }, [categories]);
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const aim = useRef<(point: Vector) => void>(() => {});
  const running = useRef(true);
  const [paused, setPaused] = useState(false);

  useEffect(() => { running.current = !paused; }, [paused]);

  useEffect(() => {
    const el = box.current;
    const c = canvas.current?.getContext("2d");
    if (!el || !canvas.current || !c) return;
    const surface = canvas.current;
    const labels = [...el.querySelectorAll<HTMLElement>("[data-skill]")];
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    let { yaw, pitch } = START;
    let [speed, lift, frame, last, onScreen, hovering, dragged] = [0, 0, 0, 0, false, false, false];
    let goal: { yaw: number; pitch: number } | null = null;
    let grab: { x: number; y: number; at: number } | null = null;

    const paint = () => {
      labels.forEach((label, i) => Object.assign(label.style, place(items[i]!.point, yaw, pitch)));
      const size = surface.clientWidth;
      const ratio = Math.min(3, Math.max(1.5, devicePixelRatio || 1));
      if (surface.width !== Math.round(size * ratio)) surface.width = surface.height = Math.round(size * ratio);
      c.setTransform(ratio, 0, 0, ratio, 0, 0);
      c.clearRect(0, 0, size, size);
      const middle = size / 2;
      const radius = size * 0.41;
      const glow = c.createRadialGradient(middle, middle, 0, middle, middle, radius * 1.15);
      glow.addColorStop(0, "rgb(124 77 239 / 0.2)");
      glow.addColorStop(0.75, "rgb(56 120 248 / 0.09)");
      glow.addColorStop(1, "rgb(56 120 248 / 0)");
      c.fillStyle = glow;
      c.fillRect(0, 0, size, size);
      // Pieces with a similar distance share one stroke, which is far cheaper than drawing each alone.
      const shades = Array.from({ length: 6 }, () => new Path2D());
      const line = (at: (t: number) => Vector) => {
        let before = rotate(at(0), yaw, pitch);
        for (let i = 1; i <= 48; i++) {
          const point = rotate(at(i / 48), yaw, pitch);
          const shade = shades[Math.min(5, Math.floor((point[2] + 1) * 3))]!;
          shade.moveTo(middle + before[0] * radius, middle + before[1] * radius);
          shade.lineTo(middle + point[0] * radius, middle + point[1] * radius);
          before = point;
        }
      };
      c.lineWidth = 1;
      for (let i = 0; i < 6; i++) {
        const turn = (i / 6) * Math.PI;
        line((t) => [Math.cos(t * Math.PI * 2) * Math.cos(turn), Math.sin(t * Math.PI * 2), Math.cos(t * Math.PI * 2) * Math.sin(turn)]);
      }
      for (const y of [-0.62, 0, 0.62]) {
        const ring = Math.sqrt(1 - y * y);
        line((t) => [Math.cos(t * Math.PI * 2) * ring, y, Math.sin(t * Math.PI * 2) * ring]);
      }
      shades.forEach((shade, i) => {
        const near = (i + 0.5) / 6;
        c.strokeStyle = `rgb(${Math.round(139 - near * 60)} ${Math.round(92 + near * 100)} 246 / ${(0.07 + near * 0.3).toFixed(3)})`;
        c.stroke(shade);
      });
    };
    const tick = (now: number) => {
      const seconds = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (goal) {
        const ease = still.matches ? 1 : 1 - Math.exp(-seconds * 6);
        yaw += (goal.yaw - yaw) * ease;
        pitch += (goal.pitch - pitch) * ease;
        if (Math.abs(goal.yaw - yaw) + Math.abs(goal.pitch - pitch) < 0.002) goal = null;
      } else if (!grab) {
        const cruise = running.current && !still.matches && !hovering ? SPIN : 0;
        const ease = 1 - Math.exp(-seconds * 2.2);
        speed += (cruise - speed) * ease;
        lift += (0 - lift) * ease;
        yaw += speed * seconds;
        pitch = Math.max(-1.1, Math.min(1.1, pitch + lift * seconds));
      }
      paint();
      const resting = !goal && !grab && still.matches && Math.abs(speed) + Math.abs(lift) < 0.004;
      frame = onScreen && !resting ? requestAnimationFrame(tick) : 0;
    };
    const wake = () => {
      if (frame || !onScreen) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };
    aim.current = (point) => {
      goal = facing(point, yaw);
      speed = lift = 0;
      wake();
    };

    const down = (e: PointerEvent) => {
      if (e.button) return;
      grab = { x: e.clientX, y: e.clientY, at: e.timeStamp };
      dragged = false;
      goal = null;
      wake();
    };
    const move = (e: PointerEvent) => {
      hovering = e.pointerType === "mouse" && e.target instanceof Element && e.target.closest("[data-skill]") !== null;
      if (!grab) return;
      const [dx, dy] = [e.clientX - grab.x, e.clientY - grab.y];
      if (!dragged && Math.hypot(dx, dy) < 6) return;
      if (!dragged) el.setPointerCapture(e.pointerId);
      dragged = true;
      const perPixel = 2.4 / el.clientWidth;
      const seconds = Math.max(4, e.timeStamp - grab.at) / 1000;
      yaw += dx * perPixel;
      pitch = Math.max(-1.1, Math.min(1.1, pitch - dy * perPixel));
      speed = Math.max(-6, Math.min(6, (dx * perPixel) / seconds));
      lift = Math.max(-4, Math.min(4, (-dy * perPixel) / seconds));
      grab = { x: e.clientX, y: e.clientY, at: e.timeStamp };
    };
    const up = () => { grab = null; };
    const leave = () => { hovering = false; };
    const click = (e: MouseEvent) => {
      if (!dragged) return;
      e.stopPropagation(); // the end of a drag is not a choice
      dragged = false;
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("pointerleave", leave);
    el.addEventListener("click", click, true);
    const sizes = new ResizeObserver(paint);
    sizes.observe(el);
    const leaveStage = onStage(el, (now) => {
      onScreen = now;
      wake();
    });
    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      leaveStage();
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("pointerleave", leave);
      el.removeEventListener("click", click, true);
    };
  }, [items]);

  return (
    <div className="mx-auto w-full max-w-[34rem]">
      <div ref={box} aria-hidden data-globe className="@container relative aspect-square cursor-grab touch-pan-y overflow-clip select-none active:cursor-grabbing">
        <canvas ref={canvas} className="absolute inset-0 size-full" />
        {items.map((item) => (
          <button
            key={item.name}
            type="button"
            tabIndex={-1}
            data-skill={item.name}
            data-on={item.name === skill || undefined}
            data-group={item.category === category || undefined}
            style={place(item.point, START.yaw, START.pitch)}
            onClick={() => { aim.current(item.point); onPick(item.category, item.name); }}
            className="absolute top-1/2 left-1/2 rounded-full border border-transparent px-3 py-1.5 font-display text-[clamp(0.85rem,2.6vw,1.15rem)] font-medium whitespace-nowrap text-text hover:border-violet data-group:text-violet-text data-on:border-cyan data-on:bg-action data-on:text-white"
          >
            {item.name}
          </button>
        ))}
      </div>
      <p className="mt-3 flex items-center justify-center gap-4 text-base text-muted">
        <span>Drag to spin. Choose a skill to see its projects.</span>
        <button type="button" onClick={() => setPaused(!paused)} className="link shrink-0 motion-reduce:hidden">{paused ? "Start" : "Pause"} spinning</button>
      </p>
    </div>
  );
}
