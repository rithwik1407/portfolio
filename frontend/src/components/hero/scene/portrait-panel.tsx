"use client";

import { useTexture } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { AdditiveBlending, Color, Matrix4, ShaderMaterial, SRGBColorSpace, Vector3, type Group, type Mesh, type Texture } from "three";

export const PANEL = { width: 2.7, height: 3.9 };
const MARGIN = 0.5; // room around the glass for its glow
const PORTRAIT = { width: 2.93, height: 3.8 };
const SINK = 0.24; // how far the photograph continues below the glass

// Signed distance to a rounded rectangle: one plane draws the glass, its edge and its glow.
const roundedBox = /* glsl */ `
  float roundedBox(vec2 p, vec2 half_, float r) {
    vec2 q = abs(p) - half_ + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }`;
const flatVertex = /* glsl */ `
  varying vec2 vPos;
  void main() { vPos = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const glassFragment = /* glsl */ `
  uniform vec3 uViolet, uBlue, uDeep;
  varying vec2 vPos;
  ${roundedBox}
  void main() {
    vec2 half_ = vec2(${(PANEL.width / 2).toFixed(3)}, ${(PANEL.height / 2).toFixed(3)});
    float d = roundedBox(vPos, half_, 0.24);
    float side = smoothstep(-1.2, 1.2, vPos.x + vPos.y * 0.12);
    vec3 tint = mix(uViolet, uBlue, side);
    float inside = 1.0 - smoothstep(-0.01, 0.0, d);
    float halo = exp(-1.6 * dot(vPos - vec2(0.0, 0.35), vPos - vec2(0.0, 0.35)) * 0.55);
    float edge = exp(-abs(d) * 9.0);
    vec3 colour = uDeep + tint * (0.10 + 0.34 * halo + 0.45 * edge);
    float glow = exp(-max(d, 0.0) * 7.5) * 0.34 * (1.0 - smoothstep(0.25, 0.48, d));
    gl_FragColor = vec4(mix(tint, colour, inside), mix(glow, 0.86, inside));
    #include <colorspace_fragment>
  }`;

const edgeFragment = /* glsl */ `
  uniform vec3 uViolet, uBlue;
  uniform float uStrength;
  varying vec2 vPos;
  ${roundedBox}
  void main() {
    vec2 half_ = vec2(${(PANEL.width / 2).toFixed(3)}, ${(PANEL.height / 2).toFixed(3)});
    float d = roundedBox(vPos, half_, 0.24);
    vec3 tint = mix(uViolet, uBlue, smoothstep(-1.2, 1.2, vPos.x + vPos.y * 0.12));
    float hot = smoothstep(0.35, 1.0, sin(atan(vPos.y, vPos.x) * 2.0 - 0.7));
    float line = 1.0 - smoothstep(0.008, 0.024, abs(d));
    float sheen = (1.0 - smoothstep(-0.01, 0.0, d)) * smoothstep(0.16, 0.0, abs(vPos.x * 0.8 + vPos.y * 0.6 - 1.55)) * 0.05;
    gl_FragColor = vec4(mix(tint, vec3(1.0), hot * 0.55 * line), (line * (0.75 + 0.25 * hot) + exp(-abs(d) * 22.0) * 0.35) * uStrength + sheen);
    #include <colorspace_fragment>
  }`;

// The photograph on a gently curved surface, so it turns with depth instead of like a flat card.
const portraitVertex = /* glsl */ `
  uniform mat4 uToPanel;
  varying vec2 vUv;
  varying vec3 vPanel;
  float bump(vec2 at, vec2 centre, vec2 spread) { vec2 q = (at - centre) / spread; return exp(-dot(q, q)); }
  void main() {
    vUv = uv;
    vec3 p = position;
    p.z += 0.26 * bump(uv, vec2(0.49, 0.77), vec2(0.24, 0.27)) + 0.2 * bump(uv, vec2(0.49, 0.2), vec2(0.5, 0.42));
    vPanel = (uToPanel * modelMatrix * vec4(p, 1.0)).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`;
const portraitFragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uViolet, uBlue, uEye;
  varying vec2 vUv;
  varying vec3 vPanel;
  ${roundedBox}
  void main() {
    vec4 photo = texture2D(uMap, vUv);
    vec2 half_ = vec2(${(PANEL.width / 2).toFixed(3)}, ${(PANEL.height / 2).toFixed(3)});
// Cut the photo where the visitor sees the glass end, whatever the angle.
    vec2 seen = uEye.xy + (vPanel.xy - uEye.xy) * uEye.z / (uEye.z - vPanel.z);
    float d = roundedBox(seen, half_, 0.24);
    float alpha = photo.a * (1.0 - smoothstep(-0.03, 0.0, d));
    if (alpha < 0.02) discard;
    // Light from the platform reaches the lower shirt only; the face keeps its own colours.
    float lift = smoothstep(0.36, 0.05, vUv.y);
    vec3 light = mix(uViolet, uBlue, smoothstep(0.1, 0.8, vUv.x));
    gl_FragColor = vec4(photo.rgb + light * lift * 0.55, alpha * (1.0 - 0.55 * smoothstep(0.2, 0.06, vUv.y)));
    #include <colorspace_fragment>
  }`;

const violet = () => ({ value: new Color("#a855f7") });
const blue = () => ({ value: new Color("#3ba7ff") });

function createMaterials(map: Texture) {
  const shared = { transparent: true, depthWrite: false } as const;
  const edge = (strength: number, depthTest = true) =>
    new ShaderMaterial({ ...shared, depthTest, vertexShader: flatVertex, fragmentShader: edgeFragment, blending: AdditiveBlending, uniforms: { uViolet: violet(), uBlue: blue(), uStrength: { value: strength } } });
  return {
    glass: new ShaderMaterial({ ...shared, vertexShader: flatVertex, fragmentShader: glassFragment, uniforms: { uViolet: violet(), uBlue: blue(), uDeep: { value: new Color("#0b0a1e") } } }),
    back: edge(0.4),
    front: edge(1, false), // stays visible across the shirt
    portrait: new ShaderMaterial({ transparent: true, vertexShader: portraitVertex, fragmentShader: portraitFragment, uniforms: { uMap: { value: map }, uToPanel: { value: new Matrix4() }, uEye: { value: new Vector3() }, uViolet: violet(), uBlue: blue() } }),
  };
}

/** Small decorative marks in the corners of the glass: [x, y, width]. */
const MARKS: [number, number, number][] = [
  [-0.98, 1.66, 0.34], [-1.04, 1.57, 0.2], [0.86, 1.68, 0.52], [0.98, 1.59, 0.3], [1.05, 1.5, 0.16],
  [-0.92, -1.6, 0.46], [-1.02, -1.69, 0.26], [0.9, -1.62, 0.5], [1.03, -1.71, 0.24],
];

export function PortraitPanel() {
  const map = useTexture("/images/rithwik-cutout.webp", (t) => {
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 8;
  });
  const materials = useMemo(() => createMaterials(map), [map]);
  useEffect(() => () => Object.values(materials).forEach((m) => m.dispose()), [materials]);
  const panel = useRef<Group>(null);
  const portrait = useRef<Mesh>(null);
  useFrame(({ camera }) => {
    const material = portrait.current?.material;
    if (!panel.current || !(material instanceof ShaderMaterial)) return;
    panel.current.updateWorldMatrix(true, false);
    const toPanel = (material.uniforms.uToPanel!.value as Matrix4).copy(panel.current.matrixWorld).invert();
    (material.uniforms.uEye!.value as Vector3).copy(camera.position).applyMatrix4(toPanel);
  });
  const size: [number, number] = [PANEL.width + MARGIN * 2, PANEL.height + MARGIN * 2];

  return (
    <group ref={panel} position={[0, 0.5, 0]} rotation={[0.02, -0.26, -0.1]}>
      <mesh position={[0.05, -0.03, -0.16]} material={materials.back} renderOrder={1}><planeGeometry args={size} /></mesh>
      <mesh material={materials.glass} renderOrder={2}><planeGeometry args={size} /></mesh>
      <group position={[0, 0, 0.1]} rotation={[0, 0.17, 0.05]}>
        <mesh ref={portrait} position={[0, (PORTRAIT.height - PANEL.height) / 2 - SINK, 0]} material={materials.portrait} renderOrder={3}>
          <planeGeometry args={[PORTRAIT.width, PORTRAIT.height, 40, 52]} />
        </mesh>
      </group>
      <mesh position={[0, 0, 0.06]} material={materials.front} renderOrder={4}><planeGeometry args={size} /></mesh>
      {MARKS.map(([x, y, width]) => (
        <mesh key={`${x},${y}`} position={[x, y, 0.08]} renderOrder={5}>
          <planeGeometry args={[width, 0.022]} />
          <meshBasicMaterial color={x < 0 ? "#c4a1ff" : "#8cc8ff"} transparent opacity={0.6} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}
