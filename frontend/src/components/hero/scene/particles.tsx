"use client";

import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import { AdditiveBlending, Color, InstancedMesh, Object3D, type Group } from "three";

/** Small deterministic generator, so the field looks the same on every visit. */
function random(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

/** Drifting dust drawn in one call as an instanced mesh. */
export function Particles({ count }: { count: number }) {
  const group = useRef<Group>(null);
  const mesh = useRef<InstancedMesh>(null);
  const points = useMemo(() => {
    const next = random(11);
    return Array.from({ length: count }, () => {
      const radius = 2 + next() * 3.4;
      const theta = next() * Math.PI * 2;
      const height = next() * 2 - 1;
      const flat = Math.sqrt(1 - height * height) * radius;
      return { x: Math.cos(theta) * flat, y: height * radius * 0.8, z: Math.sin(theta) * flat - 0.8, size: 0.3 + next() * 0.9, cyan: next() > 0.55 };
    });
  }, [count]);

  useLayoutEffect(() => {
    const m = mesh.current;
    if (!m) return;
    const dummy = new Object3D();
    const [violet, cyan] = [new Color("#a78bfa"), new Color("#67e8f9")];
    points.forEach((p, i) => {
      dummy.position.set(p.x, p.y, p.z);
      dummy.scale.setScalar(p.size);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      m.setColorAt(i, p.cyan ? cyan : violet);
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [points]);

  useFrame(({ clock }) => {
    group.current?.rotation.set(Math.sin(clock.elapsedTime * 0.05) * 0.08, clock.elapsedTime * 0.018, 0);
  });

  return (
    <group ref={group}>
      <instancedMesh key={count} ref={mesh} args={[undefined, undefined, count]} raycast={() => null}>
        <octahedronGeometry args={[0.019, 0]} />
        <meshBasicMaterial transparent opacity={0.6} blending={AdditiveBlending} depthWrite={false} />
      </instancedMesh>
    </group>
  );
}
