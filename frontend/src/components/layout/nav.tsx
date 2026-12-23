"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import * as m from "motion/react-m";
import { AnimatePresence } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { navigation } from "@/lib/site";
import { Icon } from "@/components/ui/icon";
import { CommandButton } from "@/components/fx/command-bar";
import { ThemeToggle } from "./theme-toggle";

export function Logo() {
  return (
    <span className="flex items-center gap-2.5 font-display text-2xl font-bold">
      <svg viewBox="0 0 32 32" className="size-9" aria-hidden fill="none">
        <circle cx="16" cy="16" r="6.5" fill="var(--violet)" />
        <ellipse cx="16" cy="16" rx="14" ry="5.4" stroke="var(--cyan)" strokeWidth="2" transform="rotate(-28 16 16)" />
      </svg>
      <span className="tracking-wide uppercase">Bit<span className="text-violet-text">folio</span></span>
    </span>
  );
}

const RESUME = "hero-primary inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 font-medium text-white";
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
    <a href={resumeHref} download aria-label="Download résumé" data-magnet className={RESUME}><Icon name="download" /> Résumé</a>
  ) : (
    <Link href={resumeHref} data-magnet className={RESUME}>Résumé</Link>
  );

  return (
    <header className="no-print fixed inset-x-0 top-0 z-50">
      <div className={`site-bar transition-[background-color,backdrop-filter] duration-300 ${scrolled || open ? "glass border-x-0! border-t-0!" : "border-b border-line"}`}>
        <div className="mx-auto flex h-[4.6rem] w-[min(100%-1.75rem,92rem)] items-center justify-between xl:px-8">
          <Link href="/" aria-label="Bitfolio home" className="rounded-full px-2 py-1"><Logo /></Link>
          <nav aria-label="Main" className="hidden lg:block">
            <ul className="flex items-center whitespace-nowrap text-[0.86rem] xl:gap-2 xl:text-[0.95rem]">
              {navigation.filter((n) => n.href !== "/experience").map(({ href, label }) => (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={isCurrent(path, href) ? "page" : undefined}
                    className="block rounded-2xl border border-transparent px-2.5 py-2 text-text/85 transition-colors hover:text-text aria-[current=page]:border-violet/70 aria-[current=page]:bg-violet/25 aria-[current=page]:text-text aria-[current=page]:shadow-[0_0_22px_var(--glow)] xl:px-4"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="flex items-center gap-1.5 text-[0.95rem]">
            <CommandButton />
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
