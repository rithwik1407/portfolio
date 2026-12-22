"use client";

import { useEffect, useMemo } from "react";
import { Color, EllipseCurve, CatmullRomCurve3, Float32BufferAttribute, TubeGeometry, Vector3 } from "three";

export type Ring = { rx: number; ry: number; tilt: [number, number, number]; speed: number; from: string; to: string };

export const RINGS: Ring[] = [
  { rx: 2.35, ry: 2.2, tilt: [1.18, 0.34, 0.1], speed: 0.2, from: "#22d3ee", to: "#8b5cf6" },
  { rx: 2.72, ry: 2.6, tilt: [1.32, -0.62, 0.5], speed: -0.15, from: "#8b5cf6", to: "#38bdf8" },
  { rx: 2.95, ry: 2.8, tilt: [1.2, 0.8, -0.3], speed: 0.11, from: "#38bdf8", to: "#5b3fc4" },
];

function buildRing({ rx, ry, from, to }: Ring) {
  const flat = new EllipseCurve(0, 0, rx, ry).getPoints(72).slice(0, -1);
  const geometry = new TubeGeometry(new CatmullRomCurve3(flat.map((p) => new Vector3(p.x, p.y, 0)), true), 128, 0.0085, 5, true);
  const [a, b, mixed] = [new Color(from), new Color(to), new Color()];
  const position = geometry.getAttribute("position");
  const colors: number[] = [];
  for (let i = 0; i < position.count; i++) {
    const angle = Math.atan2(position.getY(i), position.getX(i));
    // Brightness falls off round the ring, which reads as motion even in a still frame.
    mixed.lerpColors(a, b, (Math.sin(angle) + 1) / 2).multiplyScalar(0.28 + 0.72 * ((Math.cos(angle) + 1) / 2));
    colors.push(mixed.r, mixed.g, mixed.b);
  }
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  return geometry;
}

export function Rings() {
  const geometries = useMemo(() => RINGS.map(buildRing), []);
  useEffect(() => () => geometries.forEach((g) => g.dispose()), [geometries]);
  return RINGS.map((ring, i) => (
    <mesh key={i} geometry={geometries[i]} rotation={ring.tilt}>
      <meshBasicMaterial vertexColors toneMapped={false} />
    </mesh>
  ));
}
