"use client";

import { useEffect, useMemo } from "react";
import { AdditiveBlending, Color, EllipseCurve, CatmullRomCurve3, Float32BufferAttribute, TubeGeometry, Vector3 } from "three";

export type Ring = { rx: number; ry: number; y: number; tilt: [number, number, number]; speed: number; from: string; to: string };

// Both rings pass behind the portrait and cross in front of the shirt, below the face.
export const RINGS: Ring[] = [
  { rx: 2.4, ry: 1.75, y: 0.2, tilt: [-1.12, -0.3, 0], speed: 0.16, from: "#a855f7", to: "#d946ef" },
  { rx: 2.7, ry: 1.9, y: -0.35, tilt: [-1.2, -0.42, 0.2], speed: -0.12, from: "#7c4dff", to: "#22c3ff" },
];

function buildRing({ rx, ry, from, to }: Ring, tube: number) {
  const flat = new EllipseCurve(0, 0, rx, ry).getPoints(72).slice(0, -1);
  const geometry = new TubeGeometry(new CatmullRomCurve3(flat.map((p) => new Vector3(p.x, p.y, 0)), true), 160, tube, 6, true);
  const [a, b, mixed] = [new Color(from), new Color(to), new Color()];
  const position = geometry.getAttribute("position");
  const colors: number[] = [];
  for (let i = 0; i < position.count; i++) {
    const angle = Math.atan2(position.getY(i), position.getX(i));
    // The far side is dimmer, which adds depth.
    mixed.lerpColors(a, b, (Math.cos(angle) + 1) / 2).multiplyScalar(0.2 + 0.8 * ((1 - Math.sin(angle)) / 2));
    colors.push(mixed.r, mixed.g, mixed.b);
  }
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  return geometry;
}

export function Rings() {
  const rings = useMemo(() => RINGS.map((ring) => ({ line: buildRing(ring, 0.017), glow: buildRing(ring, 0.045) })), []);
  useEffect(() => () => rings.forEach(({ line, glow }) => { line.dispose(); glow.dispose(); }), [rings]);
  return RINGS.map((ring, i) => (
    <group key={i} position={[0, ring.y, 0]} rotation={ring.tilt}>
      <mesh geometry={rings[i]!.line}><meshBasicMaterial vertexColors toneMapped={false} /></mesh>
      <mesh geometry={rings[i]!.glow} renderOrder={7}>
        <meshBasicMaterial vertexColors toneMapped={false} transparent opacity={0.13} depthWrite={false} blending={AdditiveBlending} />
      </mesh>
    </group>
  ));
}
