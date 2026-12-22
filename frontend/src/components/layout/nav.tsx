"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import * as m from "motion/react-m";
import { AnimatePresence } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { navigation } from "@/lib/site";
import { ThemeToggle } from "./theme-toggle";

export function Logo() {
  return (
    <span className="flex items-center gap-2.5 font-display text-lg font-semibold tracking-tight">
      <svg viewBox="0 0 32 32" className="size-7" aria-hidden fill="none">
        <circle cx="16" cy="16" r="6.5" fill="var(--violet)" />
        <ellipse cx="16" cy="16" rx="14" ry="5.4" stroke="var(--cyan)" strokeWidth="2" transform="rotate(-28 16 16)" />
      </svg>
      DevVerse
    </span>
  );
}

const isCurrent = (path: string, href: string) => (href === "/" ? path === "/" : path.startsWith(href));

export function Nav({ resumeHref, resumeIsFile }: { resumeHref: string; resumeIsFile: boolean }) {
  const path = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [openOn, setOpenOn] = useState<string | null>(null); // the path the menu was opened on
  const open = openOn === path; // so following a link closes it
  const toggle = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const update = () => setScrolled(scrollY > 16);
    update();
    addEventListener("scroll", update, { passive: true });
    return () => removeEventListener("scroll", update);
  }, []);

  useEffect(() => {
    if (!open) return;
    const button = toggle.current;
    const main = document.querySelectorAll<HTMLElement>("main, footer");
    const wide = matchMedia("(min-width: 64rem)");
    const close = () => setOpenOn(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      close();
      button?.focus();
    };
    document.documentElement.style.overflow = "hidden";
    main.forEach((el) => (el.inert = true));
    menu.current?.querySelector("a")?.focus();
    addEventListener("keydown", onKey);
    wide.addEventListener("change", close);
    return () => {
      document.documentElement.style.overflow = "";
      main.forEach((el) => (el.inert = false));
      removeEventListener("keydown", onKey);
      wide.removeEventListener("change", close);
    };
  }, [open]);

  const resume = resumeIsFile ? (
    <a href={resumeHref} download className="rounded-full border border-line px-4 py-2 transition-colors hover:border-violet">Download résumé</a>
  ) : (
    <Link href={resumeHref} className="rounded-full border border-line px-4 py-2 transition-colors hover:border-violet">Résumé</Link>
  );

  return (
    <header className="no-print fixed inset-x-0 top-0 z-50 pt-3 md:pt-5">
      <div className={`shell rounded-full border px-3 py-2 transition-[background-color,border-color,backdrop-filter] duration-300 lg:pl-5 ${scrolled || open ? "glass" : "border-transparent"}`}>
        <div className="flex items-center justify-between">
          <Link href="/" aria-label="DevVerse home" className="rounded-full px-2 py-1"><Logo /></Link>
          <nav aria-label="Main" className="hidden lg:block">
            <ul className="flex items-center gap-0.5 text-[0.95rem]">
              {navigation.map(({ href, label }) => (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={isCurrent(path, href) ? "page" : undefined}
                    className="rounded-full px-3 py-2 text-muted transition-colors hover:text-text aria-[current=page]:bg-elevated aria-[current=page]:text-text"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="flex items-center gap-1.5 text-[0.95rem]">
            <ThemeToggle />
            <span className="hidden lg:block">{resume}</span>
            <button
              ref={toggle}
              type="button"
              aria-expanded={open}
              aria-controls="mobile-menu"
              aria-label={open ? "Close menu" : "Open menu"}
              onClick={() => setOpenOn(open ? null : path)}
              className="grid size-10 place-items-center rounded-full lg:hidden"
            >
              <svg viewBox="0 0 24 24" className="size-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                <path d={open ? "M6 6l12 12M18 6L6 18" : "M4 9h16M4 15h16"} />
              </svg>
            </button>
          </div>
        </div>
      </div>
      <AnimatePresence>
        {open && (
          <m.div
            ref={menu}
            id="mobile-menu"
            className="shell glass mt-2 max-h-[calc(100dvh-6rem)] overflow-y-auto rounded-3xl p-5 lg:hidden"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.18 }}
          >
            <nav aria-label="Main">
              <ul>
                {navigation.map(({ href, label }) => (
                  <li key={href}>
                    <Link href={href} onClick={() => setOpenOn(null)} aria-current={isCurrent(path, href) ? "page" : undefined}
                      className="block rounded-xl px-3 py-2.5 font-display text-2xl text-muted aria-[current=page]:text-text">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
            <div className="mt-4 flex border-t border-line pt-5">{resume}</div>
          </m.div>
        )}
      </AnimatePresence>
    </header>
  );
}
