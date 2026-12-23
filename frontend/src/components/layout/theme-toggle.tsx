"use client";

import { useSyncExternalStore } from "react";

type Theme = "dark" | "light";
const EVENT = "bitfolio-theme";
const read = (): Theme => (document.documentElement.dataset.theme === "light" ? "light" : "dark");
const subscribe = (notify: () => void) => {
  addEventListener(EVENT, notify);
  return () => removeEventListener(EVENT, notify);
};
export const useTheme = () => useSyncExternalStore<Theme>(subscribe, read, () => "dark");

export function setTheme(next: Theme) {
  document.documentElement.dataset.theme = next;
  try {
    localStorage.setItem("theme", next);
  } catch {} // private browsing: the choice lasts for this page
  dispatchEvent(new Event(EVENT));
}

export function ThemeToggle() {
  const theme = useTheme();
  const next = theme === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      aria-label={`Switch to ${next} theme`}
      className="grid size-10 place-items-center rounded-full border border-line text-muted transition-colors hover:text-text"
      onClick={() => setTheme(next)}
    >
      <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
        <circle cx="12" cy="12" r="8" />
        <path d="M12 4a8 8 0 0 1 0 16Z" fill="currentColor" stroke="none" />
      </svg>
    </button>
  );
}
