"use client";

import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import { MathUtils, type Group, type Mesh } from "three";
import type { Ring } from "./rings";

type Props = { ring: Ring; phase: number; active: boolean; onActive: (on: boolean) => void; onOpen: () => void };

/** One project in orbit. Hover names it, a click opens it. The same links exist as text on the page. */
export function Satellite({ ring, phase, active, onActive, onOpen }: Props) {
  const body = useRef<Group>(null);
  const halo = useRef<Mesh>(null);
  const angle = useRef(phase);

  useFrame((_, delta) => {
    const step = Math.min(delta, 0.05);
    if (!active) angle.current += step * ring.speed; // hold still while pointed at
    body.current?.position.set(Math.cos(angle.current) * ring.rx, Math.sin(angle.current) * ring.ry, 0);
    if (halo.current) halo.current.scale.setScalar(MathUtils.damp(halo.current.scale.x, active ? 1 : 0.001, 9, step));
  });

  return (
    <group position={[0, ring.y, 0]} rotation={ring.tilt}>
      <group ref={body}>
        <mesh>
          <sphereGeometry args={[0.066, 20, 14]} />
          <meshStandardMaterial color="#c4b5fd" emissive={ring.from} emissiveIntensity={active ? 1.4 : 0.7} roughness={0.35} />
        </mesh>
        <mesh ref={halo} scale={0.001}>
          <sphereGeometry args={[0.24, 20, 14]} />
          <meshBasicMaterial color={ring.from} transparent opacity={0.28} depthWrite={false} />
        </mesh>
        {/* A larger invisible target, so a moving dot is easy to hit. */}
        <mesh
          onPointerOver={(e) => { e.stopPropagation(); onActive(true); }}
          onPointerOut={() => onActive(false)}
          onClick={(e) => { e.stopPropagation(); if (e.delta < 6) onOpen(); }}
        >
          <sphereGeometry args={[0.34, 10, 8]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>
    </group>
  );
}
