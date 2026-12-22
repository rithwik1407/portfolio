"use client";

import { AdaptiveDpr, PerformanceMonitor } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type RefObject } from "react";
import type { Group } from "three";
import { MathUtils } from "three";
import { Core } from "./core";
import { Glyphs } from "./glyphs";
import { Particles } from "./particles";
import { RINGS, Rings } from "./rings";
import { Satellite } from "./satellite";

export type Orbiter = { slug: string; name: string; category: string };
type Props = {
  projects: Orbiter[];
  active: string | null;
  onActive: (slug: string | null) => void;
  onReady: () => void;
  onLost: () => void;
};

export default function Scene({ projects, active, onActive, onReady, onLost }: Props) {
  const wrapper = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  const [compact] = useState(() => matchMedia("(max-width: 48rem), (pointer: coarse)").matches);
  const [detail, setDetail] = useState(1);
  const router = useRouter();

  // Render only while the scene is on screen and the tab is in front.
  useEffect(() => {
    let onScreen = true;
    const update = () => setVisible(onScreen && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry?.isIntersecting ?? true;
      update();
    });
    if (wrapper.current) observer.observe(wrapper.current);
    document.addEventListener("visibilitychange", update);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, []);

  return (
    <div ref={wrapper} className="size-full">
      <Canvas
        frameloop={visible ? "always" : "never"}
        dpr={[1, compact ? 1.5 : 1.75]}
        camera={{ fov: 38, position: [0, 0, 8.4] }}
        gl={{ alpha: true, antialias: !compact, powerPreference: "low-power" }}
        style={{ touchAction: "pan-y", cursor: active ? "pointer" : "auto" }}
        onCreated={({ gl }) =>
          gl.domElement.addEventListener("webglcontextlost", (event) => {
            event.preventDefault();
            onLost();
          })
        }
      >
        <PerformanceMonitor onDecline={() => setDetail(0.45)} flipflops={2} />
        <AdaptiveDpr />
        <ambientLight intensity={0.55} color="#b9b4ff" />
        <pointLight position={[-4, 3, 4]} intensity={42} color="#8b5cf6" />
        <pointLight position={[4, -2, 3]} intensity={30} color="#22d3ee" />
        <Rig>
          <Core />
          <Rings />
          {projects.map((p, i) => (
            <Satellite
              key={p.slug}
              ring={RINGS[i % RINGS.length]!}
              phase={Math.floor(i / RINGS.length) * Math.PI + (i % RINGS.length) * 2.1}
              active={active === p.slug}
              onActive={(on) => onActive(on ? p.slug : null)}
              onOpen={() => router.push(`/projects/${p.slug}`)}
            />
          ))}
          {!compact && <Glyphs />}
          <Particles count={Math.round((compact ? 90 : 240) * detail)} />
        </Rig>
        <FirstFrame onReady={onReady} />
      </Canvas>
    </div>
  );
}

function FirstFrame({ onReady }: { onReady: () => void }) {
  const done = useRef(false);
  useFrame(() => {
    if (done.current) return;
    done.current = true;
    onReady();
  });
  return null;
}

/** Eases the whole system towards the pointer and keeps it inside any viewport shape. */
function Rig({ children }: { children: React.ReactNode }) {
  const group = useRef<Group>(null);
  const pointer = usePointer();

  useFrame(({ clock, camera, size }, delta) => {
    const g = group.current;
    if (!g) return;
    const step = Math.min(delta, 0.05); // a long pause must not cause a jump
    g.rotation.x = MathUtils.damp(g.rotation.x, pointer.current.y * 0.28, 2.6, step);
    g.rotation.y = MathUtils.damp(g.rotation.y, pointer.current.x * 0.5 + Math.sin(clock.elapsedTime * 0.12) * 0.25, 2.6, step);
    const distance = 8.4 * Math.max(1, 1.02 / (size.width / size.height));
    camera.position.z = MathUtils.damp(camera.position.z, distance, 5, step);
  });
  return <group ref={group}>{children}</group>;
}

/** Pointer position across the whole window, so the object reacts while the visitor reads the text. */
function usePointer(): RefObject<{ x: number; y: number }> {
  const pointer = useRef({ x: 0, y: 0 });
  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      pointer.current.x = (e.clientX / innerWidth) * 2 - 1;
      pointer.current.y = (e.clientY / innerHeight) * 2 - 1;
    };
    addEventListener("pointermove", move, { passive: true });
    return () => removeEventListener("pointermove", move);
  }, []);
  return pointer;
}
