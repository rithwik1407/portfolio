"use client";

import { useEffect, useRef } from "react";

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
// Random values on a 128 by 128 grid, prepared once because the mountains read them millions of times.
const SIZE = 128;
const lattice = Float32Array.from({ length: SIZE * SIZE }, (_, i) => {
  const value = Math.sin((i % SIZE) * 127.1 + Math.floor(i / SIZE) * 311.7) * 43758.5453;
  return value - Math.floor(value);
});
const hash = (x: number, y: number) => lattice[(y & (SIZE - 1)) * SIZE + (x & (SIZE - 1))]!;
function noise(x: number, y: number) {
  const [ix, iy] = [Math.floor(x), Math.floor(y)];
  const [fx, fy] = [smooth(0, 1, x - ix), smooth(0, 1, y - iy)];
  const top = hash(ix, iy) * (1 - fx) + hash(ix + 1, iy) * fx;
  const bottom = hash(ix, iy + 1) * (1 - fx) + hash(ix + 1, iy + 1) * fx;
  return top * (1 - fy) + bottom * fy;
}
const ridge = (x: number, y: number) =>
  (1 - Math.abs(noise(x, y) * 2 - 1)) * 0.6 + (1 - Math.abs(noise(x * 2.3 + 7, y * 2.3) * 2 - 1)) * 0.28 + noise(x * 6, y * 6) * 0.12 + noise(x * 13, y * 13) * 0.035;

/**
 * Mountains on both sides with a valley between them. Every column of screen pixels is drawn from far to near
 * with blended light and soft edges, so the slopes stay smooth at any resolution. `width` and `height` are real pixels.
 * The work is split into short slices, so the page stays responsive. Resolves to false when `stop` is aborted.
 */
async function drawMountains(c: CanvasRenderingContext2D, width: number, height: number, cssWidth: number, stop: AbortSignal) {
  const image = c.createImageData(width, height);
  const out = image.data;
  const ROWS = 150;
  const peaks = Math.min(6.5, 2.6 + cssWidth / 370); // fewer, wider peaks on a narrow screen
  const scale = 0.6 * Math.min(1, 0.45 + cssWidth / 2200);
  const step = 0.0022; // how far apart the slope is measured
  const sideAt = (x: number) => Math.max(smooth(0.3, 0, x) ** 1.5 * 0.86, smooth(0.66, 1, x) ** 1.3 * 1.15);

  let sliceStart = performance.now();
  for (let px = 0; px < width; px++) {
    if (performance.now() - sliceStart > 7) {
      await new Promise((resume) => setTimeout(resume));
      if (stop.aborted) return false;
      sliceStart = performance.now();
    }
    const x = px / width;
    const side = sideAt(x);
    if (side < 0.002) continue;
    const beside = sideAt(x + step);
    const inward = x < 0.5 ? 1 : -1;
    const cool = smooth(0.1, 0.9, x);
    const solid = Math.min(1, side * 14);
    let [lastY, lastLight, lastLift] = [0, 0, 0];
    for (let row = 0; row <= ROWS; row++) {
      const near = row / ROWS;
      const lift = ridge(x * peaks + near * 0.6, near * 4 + 2) * scale * side;
      const next = ridge((x + step) * peaks + near * 0.6, near * 4 + 2) * scale * beside;
      // The light stands in the valley, so slopes that look inwards catch it and ridge lines glow.
      const slope = (inward * (lift - next)) / step;
      const crest = row ? Math.max(0, lastLift - lift) * ROWS : 0;
      const light = Math.min(1, Math.max(0, slope * 0.13 * (6.5 / peaks) + crest * 0.055)) ** 1.6 * (1 - 0.75 * near);
      const y = height * (0.68 + near * 0.5 - lift);
      if (row && y > lastY) {
        for (let py = Math.max(0, Math.floor(lastY)); py < Math.min(height, Math.ceil(y)); py++) {
          const blend = Math.min(1, Math.max(0, (py + 0.5 - lastY) / (y - lastY)));
          const glow = lastLight + (light - lastLight) * blend;
          const cover = Math.min(1, py + 1 - lastY); // the top pixel is only partly covered
          const at = (py * width + px) * 4;
          const under = out[at + 3]! ? 1 - cover : 0;
          out[at] = (5 + glow * (150 - 50 * cool)) * (1 - under) + out[at]! * under;
          out[at + 1] = (4 + glow * (62 + 34 * cool)) * (1 - under) + out[at + 1]! * under;
          out[at + 2] = (12 + glow * 235) * (1 - under) + out[at + 2]! * under;
          out[at + 3] = Math.max(out[at + 3]!, 255 * solid * cover);
        }
      }
      [lastY, lastLight, lastLift] = [y, light, lift];
    }
  }
  c.putImageData(image, 0, 0);
  return true;
}

function drawWave(c: CanvasRenderingContext2D, width: number, height: number, time: number) {
  const columns = Math.min(170, Math.max(72, Math.round(width / 8)));
  for (let row = 0; row < 24; row++) {
    const near = row / 24;
    for (let col = 0; col <= columns; col++) {
      const x = col / columns;
      const swell = Math.sin(x * 9 + near * 2.4 + time * 0.35) * 0.5 + Math.sin(x * 4.2 - near * 3 - time * 0.22) * 0.5;
      const y = 0.66 + near * 0.34 - swell * 0.085 * (0.5 + near) - 0.1 * Math.exp(-(((x - 0.48) / 0.15) ** 2)) * (1 - near * 0.6);
      const crest = 0.5 + swell * 0.5;
      c.globalAlpha = smooth(0.06, 0.4, x) * smooth(0.98, 0.62, x) * (0.2 + crest * crest * 0.8) * (1 - near * 0.55);
      c.fillStyle = x > 0.55 ? "#7d8bff" : "#a35cff";
      const size = 1.2 + near;
      c.fillRect(x * width, y * height, size, size);
    }
  }
  c.globalAlpha = 1;
}

/** Decorative scenery behind the hero. It rests when off screen, and stays still with reduced motion. */
export function Landscape() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const c = canvas?.getContext("2d");
    if (!canvas || !c) return;
    const mountains = document.createElement("canvas");
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    let [width, height, frame, last, onScreen] = [0, 0, 0, 0, true];
    let drawing = new AbortController();

    const paint = (now: number) => {
      if (!canvas.width || !canvas.height) return; // hidden, or leaving the page
      c.clearRect(0, 0, width, height);
      drawWave(c, width, height, now / 1000);
      c.drawImage(mountains, 0, 0, width, height);
    };
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      if (now - last < 32) return;
      last = now;
      paint(now);
    };
    const update = () => {
      cancelAnimationFrame(frame);
      if (still.matches) paint(4000);
      else if (onScreen && !document.hidden) frame = requestAnimationFrame(loop);
    };
    const resize = () => {
      const ratio = Math.min(3, Math.max(1.5, devicePixelRatio));
      if (canvas.clientWidth === width && canvas.clientHeight === height) return;
      [width, height] = [canvas.clientWidth, canvas.clientHeight];
      for (const target of [canvas, mountains]) {
        target.width = Math.round(width * ratio);
        target.height = Math.round(height * ratio);
      }
      c.scale(ratio, ratio);
      const brush = mountains.getContext("2d");
      drawing.abort();
      drawing = new AbortController();
      if (brush && mountains.width && mountains.height)
        void drawMountains(brush, mountains.width, mountains.height, width, drawing.signal).then((done) => done && paint(last || 4000));
      paint(last || 4000);
    };
    const sizes = new ResizeObserver(resize);
    const visibility = new IntersectionObserver(([entry]) => {
      onScreen = entry?.isIntersecting ?? true;
      update();
    });
    sizes.observe(canvas);
    visibility.observe(canvas);
    document.addEventListener("visibilitychange", update);
    still.addEventListener("change", update);
    return () => {
      cancelAnimationFrame(frame);
      drawing.abort();
      sizes.disconnect();
      visibility.disconnect();
      document.removeEventListener("visibilitychange", update);
      still.removeEventListener("change", update);
    };
  }, []);
  return <canvas ref={ref} aria-hidden data-landscape className="absolute inset-x-0 bottom-0 h-[24rem] w-full lg:h-[46%]" />;
}
