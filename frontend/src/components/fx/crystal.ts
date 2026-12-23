/**
 * Pictures of the crystal arrow in many 3D poses. The browser shows them as its own mouse cursor, so the operating
 * system moves the arrow and it is exactly as fast as a normal one. Browsers limit such pictures to 32 by 32 pixels.
 */
type Point = [number, number, number];
type Face = { points: Point[]; colour: Point };

const SIZE = 32;
const TIP = 2.5;
const VIOLET: Point = [168, 85, 247];
const CYAN: Point = [34, 211, 238];
const WHITE: Point = [255, 255, 255];
const AXIS = Math.atan2(6.5, 14); // from the tip to the middle of the arrow
const mix = (a: Point, b: Point, k: number) => a.map((v, i) => v + (b[i]! - v) * k) as Point;
const css = (c: Point) => `rgb(${c.map(Math.round).join(" ")})`;

const OUTLINE = [[0, 0], [0, 24], [6, 18.5], [10, 28], [14.5, 26], [10.5, 17], [18.5, 16.5]] as const;
const FACES: Face[] = OUTLINE.flatMap(([x, y], i) => {
  const [nextX, nextY] = OUTLINE[(i + 1) % OUTLINE.length]!;
  const colour = mix(VIOLET, CYAN, i / (OUTLINE.length - 1));
  return [6, -6].map((depth) => ({ colour, points: [[x, y, 0], [nextX, nextY, 0], [6.5, 14, depth]] as Point[] }));
});

const spin = (a: number, b: number, angle: number) => [a * Math.cos(angle) - b * Math.sin(angle), a * Math.sin(angle) + b * Math.cos(angle)] as const;

/** Turns a point round the arrow's own length, then tips it. The tip stays where it is, so aiming never changes. */
function pose([x, y, z]: Point, turn: number, tip: number): Point {
  [x, y] = spin(x, y, AXIS);
  [z, x] = spin(z, x, turn);
  [x, y] = spin(x, y, -AXIS);
  [y, z] = spin(y, z, tip);
  return [x, y, z];
}

function drawArrow(c: CanvasRenderingContext2D, turn: number, tip: number) {
  const faces = FACES.map(({ points, colour }) => {
    const p = points.map((q) => pose(q, turn, tip));
    const [a, b, d] = p as [Point, Point, Point];
    const [u, v] = [b, d].map((q) => q.map((n, i) => n - a[i]!)) as [Point, Point];
    const normal: Point = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const length = Math.hypot(...normal) * (normal[2] < 0 ? -1 : 1) || 1;
    const light = Math.max(0, (normal[0] * -0.45 + normal[1] * -0.65 + normal[2] * 0.62) / length);
    return { p, depth: a[2] + b[2] + d[2], light, colour };
  }).sort((a, b) => a.depth - b.depth);
  const trace = (p: Point[]) => {
    c.beginPath();
    for (const [x, y, z] of p) c.lineTo(TIP + (x * 160) / (160 - z), TIP + (y * 160) / (160 - z));
    c.closePath();
  };
  c.lineJoin = "round";
  c.strokeStyle = "rgb(12 6 32 / 0.85)"; // a dark rim keeps the arrow visible on light pages
  c.lineWidth = 2.6;
  for (const f of faces) { trace(f.p); c.stroke(); }
  c.lineWidth = 0.55;
  for (const f of faces) {
    trace(f.p);
    const lit = mix(mix([0, 0, 0], f.colour, 0.5), f.colour, Math.sqrt(f.light));
    c.fillStyle = css(mix(lit, WHITE, f.light ** 7 * 0.7));
    c.strokeStyle = css(mix(f.colour, WHITE, 0.65));
    c.fill();
    c.stroke();
  }
}

function drawBeam(c: CanvasRenderingContext2D) {
  c.lineCap = "round";
  for (const [colour, width] of [["rgb(12 6 32 / 0.7)", 4.5], ["#22d3ee", 2.6], ["#ecfeff", 1]] as const) {
    c.strokeStyle = colour;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(16, 5);
    c.lineTo(16, 27);
    c.stroke();
  }
}

/** One picture as a CSS cursor value, sharp on ordinary and high-density screens. */
function toCursor(draw: (c: CanvasRenderingContext2D) => void, x: number, y: number, fallback: string) {
  const densities = [...new Set([1, Math.min(3, Math.max(2, Math.ceil(devicePixelRatio || 1)))])];
  const urls = densities.map((density) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = SIZE * density;
    const c = canvas.getContext("2d")!;
    c.scale(density, density);
    draw(c);
    return canvas.toDataURL();
  });
  const sharp = `image-set(${urls.map((url, i) => `url("${url}") ${densities[i]}x`).join(", ")}) ${x} ${y}, ${fallback}`;
  for (const src of urls) void preload(src);
  return CSS.supports("cursor", sharp) ? sharp : `url("${urls[0]}") ${x} ${y}, ${fallback}`;
}

// Decoded in advance and kept, so changing pose never shows a gap.
const kept: HTMLImageElement[] = [];
function preload(src: string) {
  const image = new Image();
  image.src = src;
  kept.push(image);
  return image.decode().catch(() => undefined);
}

export const TURNS = 7;
export const TIPS = 3;
export const ROLL = 14;
const REST_TURN = 0.12;
export type CrystalCursors = { tilt: string[]; roll: string[]; beam: string };

let ready: CrystalCursors | null = null;
/**
 * The arrow is usable at once, in its resting pose. The other poses are drawn one at a time afterwards, so neither the
 * page nor a slow computer has to wait for them.
 */
export function crystalCursors(): CrystalCursors {
  if (ready) return ready;
  const arrow = (turn: number, tip: number) => toCursor((c) => drawArrow(c, turn, tip), TIP, TIP, "auto");
  const resting = arrow(REST_TURN, 0);
  const cursors = (ready = {
    tilt: Array<string>(TURNS * TIPS).fill(resting),
    roll: Array<string>(ROLL).fill(resting),
    beam: toCursor(drawBeam, 16, 16, "text"),
  });
  const jobs = [
    ...cursors.roll.map((_, i) => () => { cursors.roll[i] = arrow(REST_TURN + ((i + 1) / ROLL) * Math.PI * 2, 0); }),
    ...cursors.tilt.map((_, i) => () => {
      if (i !== RESTING) cursors.tilt[i] = arrow((((i % TURNS) - 3) / 3) * 0.95 + REST_TURN, (Math.floor(i / TURNS) - 1) * 0.4);
    }),
  ];
  const next = () => {
    jobs.pop()?.();
    if (jobs.length) setTimeout(next, 8);
  };
  setTimeout(next, 8);
  return ready;
}

/** Which tilt picture suits a speed in pixels per millisecond. */
export function tiltIndex(vx: number, vy: number) {
  const step = (v: number, steps: number, full: number) => {
    const half = (steps - 1) / 2;
    return half + Math.round(Math.max(-1, Math.min(1, v / full)) * half);
  };
  return step(-vy, TIPS, 1.6) * TURNS + step(vx, TURNS, 2);
}
export const RESTING = tiltIndex(0, 0);
