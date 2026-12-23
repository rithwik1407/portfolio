"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { AdditiveBlending, Color, DoubleSide, Float32BufferAttribute, ShaderMaterial, TorusGeometry, type Group, type Mesh } from "three";

const vertex = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vLocal;
  void main() { vUv = uv; vLocal = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const poolFragment = /* glsl */ `
  uniform vec3 uViolet, uBlue; uniform float uTime;
  varying vec3 vLocal;
  void main() {
    float r = length(vLocal.xy) / 1.6;
    float core = exp(-r * r * 9.0) * (0.92 + 0.08 * sin(uTime * 1.6));
    vec3 tint = mix(uViolet, uBlue, smoothstep(-0.9, 0.5, vLocal.x));
    gl_FragColor = vec4(mix(tint, vec3(0.85, 0.96, 1.0), core * core), core + 0.16 * (1.0 - smoothstep(0.2, 1.0, r)));
    #include <colorspace_fragment>
  }`;
const beamFragment = /* glsl */ `
  uniform vec3 uViolet, uBlue; uniform float uTime;
  varying vec2 vUv; varying vec3 vLocal;
  void main() {
    float rays = 0.7 + 0.3 * sin(vUv.x * 60.0 + uTime * 0.6) * sin(vUv.x * 23.0 - uTime * 0.4);
    gl_FragColor = vec4(mix(uViolet, uBlue, smoothstep(-0.8, 0.4, vLocal.x)), pow(1.0 - vUv.y, 1.6) * 0.3 * rays);
    #include <colorspace_fragment>
  }`;

function glowRing(radius: number, tube: number) {
  const geometry = new TorusGeometry(radius, tube, 8, 120);
  const [a, b, mixed] = [new Color("#c026ff"), new Color("#38b6ff"), new Color()];
  const position = geometry.getAttribute("position");
  const colors: number[] = [];
  for (let i = 0; i < position.count; i++) {
    mixed.lerpColors(a, b, Math.min(1, Math.max(0, position.getX(i) / radius * 0.7 + 0.55)));
    colors.push(mixed.r, mixed.g, mixed.b);
  }
  return geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
}

/** The lit disc under the portrait, and the light rising from it. */
export function Platform() {
  const parts = useMemo(() => {
    const light = (fragmentShader: string) =>
      new ShaderMaterial({ vertexShader: vertex, fragmentShader, transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, uniforms: { uTime: { value: 0 }, uViolet: { value: new Color("#8b3dff") }, uBlue: { value: new Color("#2f9bff") } } });
    return { rings: [glowRing(1.62, 0.017), glowRing(1.2, 0.009), glowRing(0.78, 0.007)], pool: light(poolFragment), beam: light(beamFragment) };
  }, []);
  useEffect(() => () => [...parts.rings, parts.pool, parts.beam].forEach((p) => p.dispose()), [parts]);
  const root = useRef<Group>(null);
  useFrame(({ clock }) => {
    root.current?.traverse((item) => {
      const material = (item as Mesh).material;
      if (material instanceof ShaderMaterial) material.uniforms.uTime!.value = clock.elapsedTime;
    });
  });

  return (
    <group ref={root} position={[0, -2.22, 0]}>
      <mesh position={[0, -0.09, 0]}>
        <cylinderGeometry args={[1.62, 1.56, 0.16, 96]} />
        <meshStandardMaterial color="#0c0a1c" roughness={0.5} metalness={0.4} />
      </mesh>
      <group rotation={[-Math.PI / 2, 0, 0]}>
        <mesh geometry={parts.rings[0]} position={[0, 0, -0.14]}><meshBasicMaterial vertexColors toneMapped={false} /></mesh>
        <mesh geometry={parts.rings[0]}><meshBasicMaterial vertexColors toneMapped={false} transparent opacity={0.55} /></mesh>
        <mesh geometry={parts.rings[1]} position={[0, 0, 0.02]}><meshBasicMaterial vertexColors toneMapped={false} /></mesh>
        <mesh geometry={parts.rings[2]} position={[0, 0, 0.03]}><meshBasicMaterial vertexColors toneMapped={false} /></mesh>
        <mesh position={[0, 0, 0.04]} material={parts.pool} renderOrder={6}><circleGeometry args={[1.6, 64]} /></mesh>
      </group>
      <mesh position={[0, 0.5, 0]} material={parts.beam} renderOrder={6}><cylinderGeometry args={[1.12, 0.62, 1, 64, 1, true]} /></mesh>
    </group>
  );
}
