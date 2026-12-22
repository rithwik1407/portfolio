"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  AdditiveBlending, BackSide, Color, EdgesGeometry, FrontSide, IcosahedronGeometry, ShaderMaterial, type Group, type Mesh, type Side,
} from "three";

// Facets are shaded from the surface normal alone: no environment map, no shadows, no extra passes.
const vertex = /* glsl */ `
  varying vec3 vPosition;
  varying vec3 vLocal;
  void main() {
    vec4 p = modelViewMatrix * vec4(position, 1.0);
    vPosition = p.xyz;
    vLocal = position;
    gl_Position = projectionMatrix * p;
  }`;
const fragment = /* glsl */ `
  uniform vec3 uDeep, uViolet, uCyan;
  uniform float uTime, uOpacity;
  varying vec3 vPosition;
  varying vec3 vLocal;
  void main() {
    vec3 n = normalize(cross(dFdx(vPosition), dFdy(vPosition)));
    vec3 view = normalize(-vPosition);
    float facing = abs(dot(n, view));
    float rim = pow(1.0 - facing, 2.2);
    float key = max(dot(n, normalize(vec3(-0.55, 0.7, 0.5))), 0.0);
    float fill = max(dot(n, normalize(vec3(0.8, -0.5, 0.35))), 0.0);
    float pulse = 0.5 + 0.5 * sin(vLocal.y * 2.4 - uTime * 0.9);
    vec3 colour = uDeep + uViolet * (pow(key, 2.0) * 0.5 + 0.05 * pulse) + uCyan * pow(fill, 2.0) * 0.22;
    colour += mix(uViolet, uCyan, smoothstep(-0.8, 0.8, vLocal.x - vLocal.y)) * rim * 0.75;
    gl_FragColor = vec4(colour, uOpacity * (0.72 + rim * 0.28));
    #include <colorspace_fragment>
  }`;

function createMaterial(side: Side, opacity: number) {
  return new ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    transparent: true,
    depthWrite: false,
    side,
    uniforms: {
      uDeep: { value: new Color("#0b0820") }, uViolet: { value: new Color("#8b5cf6") }, uCyan: { value: new Color("#22d3ee") },
      uTime: { value: 0 }, uOpacity: { value: opacity },
    },
  });
}

/** A faceted crystal with a counter-rotating wire shell. */
export function Core() {
  const crystal = useRef<Group>(null);
  const shell = useRef<Mesh>(null);
  const front = useRef<ShaderMaterial>(null);
  const parts = useMemo(() => {
    const solid = new IcosahedronGeometry(1.32, 1);
    return { solid, edges: new EdgesGeometry(solid), back: createMaterial(BackSide, 0.9), front: createMaterial(FrontSide, 0.66) };
  }, []);
  useEffect(() => () => Object.values(parts).forEach((p) => p.dispose()), [parts]);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (crystal.current) {
      crystal.current.rotation.set(t * 0.07, t * 0.13, 0);
      crystal.current.position.y = Math.sin(t * 0.6) * 0.06;
    }
    if (shell.current) shell.current.rotation.set(-t * 0.05, -t * 0.08, t * 0.03);
    if (front.current) front.current.uniforms.uTime!.value = t;
  });

  return (
    <>
      <group ref={crystal}>
        <mesh geometry={parts.solid} material={parts.back} renderOrder={1} />
        <mesh scale={0.34} renderOrder={2}>
          <icosahedronGeometry args={[1.32, 0]} />
          <meshStandardMaterial color="#6d4be0" emissive="#5b3fc4" emissiveIntensity={0.5} flatShading roughness={0.3} />
        </mesh>
        <mesh geometry={parts.solid} renderOrder={3}>
          <primitive object={parts.front} ref={front} attach="material" />
        </mesh>
        <lineSegments geometry={parts.edges} renderOrder={4}>
          <lineBasicMaterial color="#c7d2fe" transparent opacity={0.2} blending={AdditiveBlending} depthWrite={false} />
        </lineSegments>
      </group>
      <mesh ref={shell} renderOrder={5}>
        <icosahedronGeometry args={[1.72, 1]} />
        <meshBasicMaterial wireframe color="#38bdf8" transparent opacity={0.1} depthWrite={false} />
      </mesh>
    </>
  );
}
