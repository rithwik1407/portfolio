"use client";

import { Float } from "@react-three/drei";
import { useEffect, useMemo } from "react";
import { CanvasTexture, SRGBColorSpace } from "three";

const SYMBOLS: { text: string; at: [number, number, number]; color: string }[] = [
  { text: "</>", at: [-2.5, 1.85, 0.4], color: "#a78bfa" },
  { text: "{ }", at: [2.75, 1.7, -0.6], color: "#67e8f9" },
  { text: "λ", at: [2.35, -2.05, 0.5], color: "#a78bfa" },
  { text: "∇", at: [-2.75, -1.6, -0.4], color: "#38bdf8" },
];

function draw(text: string, color: string) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const context = canvas.getContext("2d");
  if (context) {
    const family = getComputedStyle(document.documentElement).getPropertyValue("--font-jetbrains-mono") || "monospace";
    context.font = `500 52px ${family}`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillStyle = color;
    context.fillText(text, 64, 66);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** Programming symbols that float at the edge of the scene. */
export function Glyphs() {
  const textures = useMemo(() => SYMBOLS.map((s) => draw(s.text, s.color)), []);
  useEffect(() => () => textures.forEach((t) => t.dispose()), [textures]);
  return SYMBOLS.map((s, i) => (
    <Float key={s.text} speed={1.1} rotationIntensity={0} floatIntensity={0.7} position={s.at}>
      <sprite scale={0.72} raycast={() => null}>
        <spriteMaterial map={textures[i]} transparent opacity={0.62} depthWrite={false} />
      </sprite>
    </Float>
  ));
}
