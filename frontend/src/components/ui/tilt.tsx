"use client";

import * as m from "motion/react-m";
import { useMotionTemplate, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import type { PointerEvent, ReactNode } from "react";

const spring = { stiffness: 160, damping: 20, mass: 0.6 };

/** A small 3D tilt and accent glow that follow the mouse. Touch and reduced motion get neither. */
export function Tilt({ children, className = "", degrees = 6 }: { children: ReactNode; className?: string; degrees?: number }) {
  const reduced = useReducedMotion();
  const x = useMotionValue(0.5);
  const y = useMotionValue(0.5);
  const glow = useSpring(0, spring);
  const rotateX = useSpring(useTransform(y, [0, 1], [degrees, -degrees]), spring);
  const rotateY = useSpring(useTransform(x, [0, 1], [-degrees, degrees]), spring);
  const left = useTransform(x, (v) => `${v * 100}%`);
  const top = useTransform(y, (v) => `${v * 100}%`);
  const background = useMotionTemplate`radial-gradient(28rem circle at ${left} ${top}, var(--glow), transparent 70%)`;

  function move(event: PointerEvent<HTMLDivElement>) {
    if (reduced || event.pointerType !== "mouse") return;
    const box = event.currentTarget.getBoundingClientRect();
    x.set((event.clientX - box.left) / box.width);
    y.set((event.clientY - box.top) / box.height);
    glow.set(1);
  }
  function leave() {
    x.set(0.5);
    y.set(0.5);
    glow.set(0);
  }

  return (
    <div className="[perspective:1100px]" onPointerMove={move} onPointerLeave={leave}>
      <m.div className={`relative ${className}`} style={{ rotateX, rotateY }}>
        {children}
        <m.div aria-hidden className="pointer-events-none absolute inset-0 rounded-[inherit] mix-blend-plus-lighter" style={{ background, opacity: glow }} />
      </m.div>
    </div>
  );
}
