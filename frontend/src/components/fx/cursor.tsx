"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { CursorEngine } from "./cursor-engine";

const KEY = "cursor";
const EVENT = "bitfolio-cursor";
const MOUSE = "(hover: hover) and (pointer: fine)";
const STILL = "(prefers-reduced-motion: reduce)";

/** "mouse", "touch" or "off". Visitors who prefer less motion, or who switched it off, keep their normal cursor. */
function readMode() {
  try {
    if (localStorage.getItem(KEY) === "off") return "off";
  } catch {} // private browsing: use the default
  if (matchMedia(STILL).matches) return "off";
  return matchMedia(MOUSE).matches ? "mouse" : "touch";
}
function subscribe(notify: () => void) {
  const queries = [matchMedia(MOUSE), matchMedia(STILL)];
  queries.forEach((q) => q.addEventListener("change", notify));
  addEventListener(EVENT, notify);
  return () => {
    queries.forEach((q) => q.removeEventListener("change", notify));
    removeEventListener(EVENT, notify);
  };
}
export const useCursorMode = () => useSyncExternalStore(subscribe, readMode, () => "off" as const);

export function setCursorEnabled(enabled: boolean) {
  try {
    if (enabled) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, "off");
  } catch {}
  dispatchEvent(new Event(EVENT));
}

export function CrystalCursor() {
  const mode = useCursorMode();
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (mode === "off" || !canvas.current) return;
    const engine = new CursorEngine(canvas.current, mode === "mouse");
    return () => engine.destroy();
  }, [mode]);
  return <canvas ref={canvas} aria-hidden popover="manual" className="fx-layer no-print" data-cursor-layer />;
}
