export type Vector = [number, number, number];

/** Spreads points evenly over a ball, so no two labels start on top of each other. */
export const onSphere = (count: number): Vector[] =>
  Array.from({ length: count }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / count;
    const ring = Math.sqrt(1 - y * y);
    const angle = i * Math.PI * (3 - Math.sqrt(5));
    return [Math.cos(angle) * ring, y, Math.sin(angle) * ring];
  });

/** Turns a point left or right by `yaw`, then up or down by `pitch`. Positive z faces the visitor. */
export function rotate([x, y, z]: Vector, yaw: number, pitch: number): Vector {
  const [turnedX, turnedZ] = [x * Math.cos(yaw) + z * Math.sin(yaw), z * Math.cos(yaw) - x * Math.sin(yaw)];
  return [turnedX, y * Math.cos(pitch) - turnedZ * Math.sin(pitch), y * Math.sin(pitch) + turnedZ * Math.cos(pitch)];
}

/** The turn that brings a point to the front, going the short way round from `yaw`. */
export function facing([x, y, z]: Vector, yaw: number): { yaw: number; pitch: number } {
  const target = Math.atan2(-x, z);
  const difference = target - yaw;
  return { yaw: yaw + Math.atan2(Math.sin(difference), Math.cos(difference)), pitch: Math.atan2(y, Math.hypot(x, z)) };
}
