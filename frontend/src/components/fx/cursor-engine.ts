import { crystalCursors, RESTING, ROLL, tiltIndex, type CrystalCursors } from "./crystal";

const TRAIL_MS = 240;
const REST_MS = 1400; // the light fades after this long without movement
const HOLD_DELAY = 250;
const HOLD_MS = 850;
const ROLL_MS = 420;
const COLOURS = ["168 85 247", "34 211 238", "232 121 249", "255 255 255"] as const;
const INTERACTIVE = "a, button, label, summary, select, [role=tab], [role=option]";

type Shard = { x: number; y: number; vx: number; vy: number; angle: number; turn: number; size: number; life: number; colour: string };
type Ring = { x: number; y: number; radius: number; speed: number; life: number; colour: string };

/**
 * Everything that goes with the crystal arrow: poses, trail, shards, hold ring, labels, spotlight and magnetic buttons.
 * The arrow itself is the browser's own cursor. Only the light around it is drawn here, and nothing runs while idle.
 */
export class CursorEngine {
  private c: CanvasRenderingContext2D;
  private abort = new AbortController();
  private cursors: CrystalCursors | null = null;
  private frame = 0;
  private last = 0;
  private width = 0;
  private height = 0;
  private x = -99;
  private y = -99;
  private vx = 0;
  private vy = 0;
  private movedAt = 0;
  private eventAt = 0;
  private inside = false;
  private target: Element | null = null;
  private painted: { style: CSSStyleDeclaration; value: string } | null = null;
  private downAt = 0;
  private downX = 0;
  private downY = 0;
  private rollAt = 0;
  private strength = 0;
  private trail: { x: number; y: number; at: number }[] = [];
  private shards: Shard[] = [];
  private rings: Ring[] = [];
  private magnet: HTMLElement | null = null;
  private pull = { x: 0, y: 0 };
  private modal: Element | null = null;

  constructor(private canvas: HTMLCanvasElement, private mouse: boolean) {
    this.c = canvas.getContext("2d")!;
    const { signal } = this.abort;
    const on = <K extends keyof WindowEventMap>(name: K, run: (e: WindowEventMap[K]) => void) => addEventListener(name, run, { signal, passive: true });
    this.resize();
    on("resize", () => this.resize());
    if (!mouse) {
      // Phones have no cursor. A tap still gets the burst, but scrolling doesn't.
      on("click", (e) => { if (e.detail) this.burst(e.clientX, e.clientY, 1); });
      return;
    }
    this.cursors = crystalCursors();
    document.documentElement.style.setProperty("--crystal", this.cursors.tilt[RESTING]!);
    document.documentElement.dataset.cursor = "crystal";
    on("pointermove", (e) => this.move(e));
    on("pointerdown", (e) => this.press(e));
    on("pointerup", () => this.release());
    on("pointercancel", () => this.release());
    on("scroll", () => this.setMagnet(null));
    document.documentElement.addEventListener("pointerleave", () => { this.inside = false; this.setMagnet(null); }, { signal });
  }

  destroy() {
    this.abort.abort();
    cancelAnimationFrame(this.frame);
    this.setMagnet(null);
    this.painted?.style.removeProperty("cursor");
    delete document.documentElement.dataset.cursor;
    document.documentElement.style.removeProperty("--crystal");
    this.c.clearRect(0, 0, this.width, this.height);
  }

  private resize() {
    const ratio = Math.min(2, devicePixelRatio || 1);
    [this.width, this.height] = [innerWidth, innerHeight];
    this.canvas.width = Math.round(this.width * ratio);
    this.canvas.height = Math.round(this.height * ratio);
    this.c.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  private move(e: PointerEvent) {
    if (e.pointerType !== "mouse") return;
    const gap = Math.max(1, e.timeStamp - this.eventAt);
    if (gap < 80) {
      const ease = 1 - Math.exp(-gap / 45);
      this.vx += ((e.clientX - this.x) / gap - this.vx) * ease;
      this.vy += ((e.clientY - this.y) / gap - this.vy) * ease;
    }
    if (!this.inside) this.trail = [];
    [this.x, this.y, this.eventAt, this.movedAt, this.inside] = [e.clientX, e.clientY, e.timeStamp, performance.now(), true];
    if (this.downAt && Math.hypot(this.x - this.downX, this.y - this.downY) > 14) this.downAt = 0; // dragging, not holding
    this.target = e.target instanceof Element ? e.target : null;
    const button = this.target?.closest<HTMLElement>("[data-magnet]") ?? null;
    this.setMagnet(button);
    this.showPose();
    this.wake();
  }

  private press(e: PointerEvent) {
    if (e.pointerType !== "mouse" || e.button) return;
    [this.downAt, this.downX, this.downY] = [performance.now(), e.clientX, e.clientY];
    this.rollAt = this.downAt;
    this.burst(e.clientX, e.clientY, 1);
  }
  private release() {
    if (this.held(performance.now()) >= 1) {
      this.rollAt = performance.now();
      this.burst(this.x, this.y, 3);
    }
    this.downAt = 0;
  }
  private held = (now: number) => (this.downAt ? Math.min(1, Math.max(0, (now - this.downAt - HOLD_DELAY) / HOLD_MS)) : 0);

  /** Gives the element under the pointer the right picture. Only that element's style changes, which keeps it cheap. */
  private showPose() {
    const { cursors, target } = this;
    if (!cursors || !(target instanceof HTMLElement || target instanceof SVGElement)) return;
    const rolled = (performance.now() - this.rollAt) / ROLL_MS;
    const value = rolled < 1 && this.rollAt
      ? cursors.roll[Math.min(ROLL - 1, Math.floor(rolled * ROLL))]!
      : isText(target) ? cursors.beam : cursors.tilt[tiltIndex(this.vx, this.vy)]!;
    if (this.painted?.style === target.style && this.painted.value === value) return;
    if (this.painted && this.painted.style !== target.style) this.painted.style.removeProperty("cursor");
    target.style.setProperty("cursor", value, "important");
    this.painted = { style: target.style, value };
  }

  private setMagnet(next: HTMLElement | null) {
    if (this.magnet && this.magnet !== next) {
      this.magnet.style.transition = "translate 0.45s cubic-bezier(0.2, 1.6, 0.4, 1)";
      this.magnet.style.translate = "";
      this.pull = { x: 0, y: 0 };
    }
    this.magnet = next;
    if (!next) return;
    const box = next.getBoundingClientRect();
    const [restX, restY] = [box.left - this.pull.x + box.width / 2, box.top - this.pull.y + box.height / 2];
    this.pull = { x: (this.x - restX) * 0.16, y: (this.y - restY) * 0.28 };
    next.style.transition = "none";
    next.style.translate = `${this.pull.x.toFixed(1)}px ${this.pull.y.toFixed(1)}px`;
  }

  private burst(x: number, y: number, power: number) {
    this.rings.push({ x, y, radius: 5, speed: 150 * Math.sqrt(power), life: 1, colour: COLOURS[0] });
    if (power > 1) this.rings.push({ x, y, radius: 2, speed: 380, life: 1.2, colour: COLOURS[1] });
    for (let i = 0; i < 16 * power; i++) {
      const [angle, speed] = [Math.random() * Math.PI * 2, (90 + Math.random() * 190) * Math.sqrt(power)];
      this.shards.push({
        x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, angle, turn: (Math.random() - 0.5) * 14,
        size: 3 + Math.random() * 4, life: 0.7 + Math.random() * 0.4, colour: COLOURS[i % 4]!,
      });
    }
    this.wake();
  }

  private wake() {
    if (this.frame) return;
    this.last = performance.now();
    this.canvas.style.display = "";
    this.frame = requestAnimationFrame(this.tick);
  }

  private tick = (now: number) => {
    const seconds = Math.min(0.05, Math.max(0, now - this.last) / 1000);
    this.last = now;
    if (now - this.movedAt > 60) { this.vx *= 0.8; this.vy *= 0.8; }
    if (this.mouse) this.showPose();
    this.stayOnTop();
    this.advance(seconds, now);
    this.paint(now);
    const busy = this.shards.length || this.rings.length || this.trail.length > 1 || this.downAt || now - this.rollAt < ROLL_MS + 50 || now - this.movedAt < REST_MS || this.strength > 0.01;
    this.frame = busy ? requestAnimationFrame(this.tick) : 0;
    if (!busy) this.canvas.style.display = "none"; // an idle full-screen layer would still cost battery
  };

  /** Dialogs open in the browser's top layer, so the canvas joins it and moves above each new one. */
  private stayOnTop() {
    const modal = document.querySelector("dialog:modal");
    if (typeof this.canvas.showPopover !== "function" || (modal === this.modal && this.canvas.matches(":popover-open"))) return;
    this.modal = modal;
    if (this.canvas.matches(":popover-open")) this.canvas.hidePopover();
    this.canvas.showPopover();
  }

  private lit = (now: number) => this.inside && (now - this.movedAt < REST_MS || this.downAt > 0);

  private advance(seconds: number, now: number) {
    this.strength += ((this.lit(now) ? 1 : 0) - this.strength) * (1 - Math.exp(-seconds * 10));
    this.trail = this.trail.filter((p) => now - p.at < TRAIL_MS);
    if (this.inside && now - this.movedAt < 40) this.trail.push({ x: this.x, y: this.y, at: now });
    this.rings = this.rings.filter((r) => ((r.radius += r.speed * seconds), (r.life -= seconds * 1.8) > 0));
    const drag = Math.exp(-seconds * 2.8);
    this.shards = this.shards.filter((s) => {
      s.x += s.vx * seconds;
      s.y += s.vy * seconds;
      s.vx *= drag;
      s.vy = s.vy * drag + 110 * seconds;
      s.angle += s.turn * seconds;
      return (s.life -= seconds * 1.6) > 0;
    });
  }

  private glow(x: number, y: number, radius: number, alpha: number) {
    const light = this.c.createRadialGradient(x, y, 0, x, y, radius);
    light.addColorStop(0, `rgb(${COLOURS[0]} / ${alpha})`);
    light.addColorStop(1, `rgb(${COLOURS[0]} / 0)`);
    this.c.fillStyle = light;
    this.c.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  private paint(now: number) {
    const { c, x, y } = this;
    c.clearRect(0, 0, this.width, this.height);
    if (this.mouse && this.strength > 0.01) {
      this.glow(x, y, 190, 0.13 * this.strength); // spotlight
      this.glow(x + 8, y + 12, 34, 0.3 * this.strength);
      this.paintTrail();
      this.paintMagnet();
      this.paintLabel();
    }
    for (const r of this.rings) {
      c.strokeStyle = `rgb(${r.colour} / ${Math.min(1, r.life) * 0.85})`;
      c.lineWidth = 3 * Math.min(1, r.life);
      c.beginPath();
      c.ellipse(r.x, r.y, r.radius, r.radius * 0.82, 0, 0, Math.PI * 2);
      c.stroke();
    }
    for (const s of this.shards) {
      c.save();
      c.translate(s.x, s.y);
      c.rotate(s.angle);
      c.scale(Math.cos(s.angle * 2), 1); // flips like a flake of glass
      c.fillStyle = `rgb(${s.colour} / ${Math.min(1, s.life)})`;
      c.beginPath();
      c.moveTo(0, -s.size);
      c.lineTo(s.size * 0.6, s.size * 0.7);
      c.lineTo(-s.size * 0.6, s.size * 0.4);
      c.fill();
      c.restore();
    }
    const held = this.held(now);
    if (held > 0) {
      c.strokeStyle = held >= 1 ? "#22d3ee" : "#e879f9";
      c.lineWidth = 3;
      c.lineCap = "round";
      c.beginPath();
      c.arc(x + 6, y + 10, 30 + (held >= 1 ? Math.sin(now / 35) * 1.5 : 0), -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * held);
      c.stroke();
    }
  }

  private paintTrail() {
    const { c } = this;
    const points = [...this.trail, { x: this.x, y: this.y, at: 0 }].reverse();
    const end = points.at(-1)!;
    if (points.length < 3 || Math.hypot(end.x - this.x, end.y - this.y) < 4) return;
    const sides = points.map((p, i) => {
      const [a, b] = [points[Math.max(0, i - 1)]!, points[Math.min(points.length - 1, i + 1)]!];
      const reach = ((1 - i / (points.length - 1)) * 3.5) / (Math.hypot(b.x - a.x, b.y - a.y) || 1);
      return [p.x, p.y, (a.y - b.y) * reach, (b.x - a.x) * reach] as const;
    });
    const fade = c.createLinearGradient(this.x, this.y, end.x, end.y);
    fade.addColorStop(0, `rgb(${COLOURS[1]} / 0.55)`);
    fade.addColorStop(0.6, `rgb(${COLOURS[0]} / 0.35)`);
    fade.addColorStop(1, `rgb(${COLOURS[0]} / 0)`);
    c.fillStyle = fade;
    c.beginPath();
    for (const [px, py, dx, dy] of sides) c.lineTo(px + dx, py + dy);
    for (const [px, py, dx, dy] of sides.reverse()) c.lineTo(px - dx, py - dy);
    c.fill();
  }

  private paintMagnet() {
    if (!this.magnet?.isConnected) return;
    const box = this.magnet.getBoundingClientRect();
    const radius = Math.min(parseFloat(getComputedStyle(this.magnet).borderTopLeftRadius) || 0, box.height / 2) + 6;
    this.c.strokeStyle = `rgb(${COLOURS[1]} / 0.9)`;
    this.c.lineWidth = 1.5;
    this.c.beginPath();
    this.c.roundRect(box.left - 6, box.top - 6, box.width + 12, box.height + 12, radius);
    this.c.stroke();
  }

  private paintLabel() {
    const { c } = this;
    const text = this.target?.closest<HTMLElement>("[data-cursor-label]")?.dataset.cursorLabel;
    if (!text) return;
    c.font = "600 14px system-ui, sans-serif";
    const width = c.measureText(text).width + 28;
    const left = Math.min(this.x + 26, this.width - width - 8);
    const top = Math.min(this.y + 24, this.height - 40);
    c.fillStyle = "#7c4def";
    c.strokeStyle = "#c4b5fd";
    c.lineWidth = 1;
    c.beginPath();
    c.roundRect(left, top, width, 32, 16);
    c.fill();
    c.stroke();
    c.fillStyle = "#fff";
    c.fillText(text, left + 14, top + 21);
  }
}

const known = new WeakMap<Element, boolean>();
/** True over readable text and text fields, where the arrow becomes a slim beam. */
function isText(el: Element) {
  let text = known.get(el);
  if (text === undefined) {
    text = el.matches("input:not([type=button], [type=submit], [type=checkbox], [type=radio]), textarea")
      || (el instanceof HTMLElement && !el.closest(INTERACTIVE) && [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim()));
    known.set(el, text);
  }
  return text;
}
