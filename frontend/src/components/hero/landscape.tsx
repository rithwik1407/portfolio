"use client";

import { useEffect, useRef } from "react";

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const hash = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
function noise(x: number, y: number) {
  const [ix, iy] = [Math.floor(x), Math.floor(y)];
  const [fx, fy] = [smooth(0, 1, x - ix), smooth(0, 1, y - iy)];
  const top = hash(ix, iy) * (1 - fx) + hash(ix + 1, iy) * fx;
  const bottom = hash(ix, iy + 1) * (1 - fx) + hash(ix + 1, iy + 1) * fx;
  return top * (1 - fy) + bottom * fy;
}
const ridge = (x: number, y: number) =>
  (1 - Math.abs(noise(x, y) * 2 - 1)) * 0.6 + (1 - Math.abs(noise(x * 2.3 + 7, y * 2.3) * 2 - 1)) * 0.28 + noise(x * 6, y * 6) * 0.12 + noise(x * 13, y * 13) * 0.035;

/** Mountains on both sides with a valley between them, drawn once as small shaded facets. */
function drawMountains(c: CanvasRenderingContext2D, width: number, height: number) {
  const COLUMNS = Math.min(440, Math.max(140, Math.round(width / 3.5)));
  const ROWS = Math.round(COLUMNS / 4);
  const point = (col: number, row: number) => {
    const across = -0.04 + (col / COLUMNS) * 1.08;
    const near = row / ROWS;
    const side = Math.max(smooth(0.3, 0.0, across) ** 1.5 * 0.86, smooth(0.66, 1.0, across) ** 1.3 * 1.15);
    const lift = ridge(across * 6.5 + near * 0.6, near * 4 + 2) * 0.6 * side * Math.min(1, 0.45 + width / 2200);
    return { x: across * width, y: height * (0.68 + near * 0.5 - lift), lift, across, side };
  };
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLUMNS; col++) {
      const [a, b, d, e] = [point(col, row), point(col + 1, row), point(col, row + 1), point(col + 1, row + 1)];
      const side = Math.max(a.side, b.side);
      if (side < 0.004) continue;
      // The light stands in the valley, so slopes that look inwards catch it and ridge lines glow.
      const slope = (a.across < 0.5 ? 1 : -1) * (a.lift - b.lift + d.lift - e.lift) * COLUMNS * 0.115;
      const crest = Math.max(0, a.lift - d.lift) * 9;
      const light = Math.min(1, Math.max(0, slope * 0.55 + crest * 0.35)) ** 1.7 * (1 - 0.75 * (row / ROWS));
      const cool = smooth(0.1, 0.9, a.across);
      const solid = Math.min(1, side * 14);
      c.fillStyle = `rgb(${5 + light * (150 - 50 * cool)} ${4 + light * (62 + 34 * cool)} ${12 + light * 235} / ${solid})`;
      c.beginPath();
      c.moveTo(a.x - 0.4, a.y);
      c.lineTo(b.x + 0.4, b.y);
      c.lineTo(e.x + 0.4, e.y + 0.8);
      c.lineTo(d.x - 0.4, d.y + 0.8);
      c.closePath();
      c.fill();
    }
  }
}

function drawWave(c: CanvasRenderingContext2D, width: number, height: number, time: number) {
  const columns = Math.min(150, Math.round(width / 9));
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

    const paint = (now: number) => {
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
      const ratio = Math.min(devicePixelRatio, 1.5);
      if (canvas.clientWidth === width && canvas.clientHeight === height) return;
      [width, height] = [canvas.clientWidth, canvas.clientHeight];
      for (const target of [canvas, mountains]) {
        target.width = width * ratio;
        target.height = height * ratio;
        target.getContext("2d")?.scale(ratio, ratio);
      }
      const brush = mountains.getContext("2d");
      if (brush) drawMountains(brush, width, height);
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
      sizes.disconnect();
      visibility.disconnect();
      document.removeEventListener("visibilitychange", update);
      still.removeEventListener("change", update);
    };
  }, []);
  return <canvas ref={ref} aria-hidden data-landscape className="absolute inset-x-0 bottom-0 h-[24rem] w-full lg:h-[46%]" />;
}
