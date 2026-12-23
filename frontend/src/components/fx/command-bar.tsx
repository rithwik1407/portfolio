"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { setTheme, useTheme } from "@/components/layout/theme-toggle";
import { Icon, type IconName } from "@/components/ui/icon";
import { assistantConfigured } from "@/lib/api";
import { matches } from "@/lib/match";
import { navigation } from "@/lib/site";
import { setCursorEnabled, useCursorMode } from "./cursor";
import { startWarp } from "./warp";

type Command = { id: string; label: string; hint: string; icon: IconName; words?: string; run: () => void | Promise<void>; stay?: boolean };
export type CommandData = {
  email: string; github: string; linkedin: string; resume: string; resumeIsFile: boolean;
  projects: { slug: string; name: string; demoUrl: string | null }[];
};

const OPEN = "bitfolio-commands";

export function CommandButton() {
  return (
    <button
      type="button"
      aria-label="Search and commands"
      aria-keyshortcuts="Control+K Meta+K"
      aria-haspopup="dialog"
      title="Search and commands (Ctrl K)"
      onClick={() => dispatchEvent(new Event(OPEN))}
      className="grid size-10 place-items-center rounded-full border border-line text-muted transition-colors hover:text-text"
    >
      <Icon name="search" />
    </button>
  );
}

/** Ctrl K or Cmd K: jump to a page or project, use a tool, or hand the words to the AI twin. */
export function CommandBar({ data }: { data: CommandData }) {
  const router = useRouter();
  const theme = useTheme();
  const cursor = useCursorMode();
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [note, setNote] = useState("");

  useEffect(() => {
    const open = () => {
      const el = dialog.current;
      if (!el || el.open) return;
      setQuery("");
      setActive(0);
      setNote("");
      document.querySelectorAll<HTMLDialogElement>("dialog[open]").forEach((d) => d.close());
      el.showModal();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "k" || !(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return;
      e.preventDefault();
      if (dialog.current?.open) dialog.current.close();
      else open();
    };
    addEventListener("keydown", onKey);
    addEventListener(OPEN, open);
    return () => {
      removeEventListener("keydown", onKey);
      removeEventListener(OPEN, open);
    };
  }, []);

  const go = (href: string) => {
    if (new URL(href, location.href).pathname !== location.pathname) startWarp();
    router.push(href);
  };
  const visit = (href: string) => void window.open(href, "_blank", "noopener,noreferrer");
  const nextTheme = theme === "dark" ? "light" : "dark";

  const commands: Command[] = [
    ...data.projects.map((p) => ({ id: `project-${p.slug}`, label: p.name, hint: "Project", icon: "code" as const, words: "open project", run: () => go(`/projects/${p.slug}`) })),
    ...navigation.map((n) => ({ id: `page-${n.label}`, label: n.label, hint: "Page", icon: "arrow" as const, words: "go to page", run: () => go(n.href) })),
    ...data.projects.flatMap((p) => p.demoUrl ? [{ id: `live-${p.slug}`, label: `Open ${p.name} live app`, hint: "New tab", icon: "spark" as const, words: "demo launch", run: () => visit(p.demoUrl!) }] : []),
    {
      id: "email", label: "Copy email address", hint: data.email, icon: "copy", words: "contact mail", stay: true,
      run: async () => {
        try {
          await navigator.clipboard.writeText(data.email);
          setNote("Email address copied");
        } catch {
          setNote(`Copying is blocked here. The address is ${data.email}`);
        }
      },
    },
    { id: "resume", label: data.resumeIsFile ? "Open résumé" : "View résumé", hint: data.resumeIsFile ? "PDF" : "Page", icon: "download", words: "resume cv download", run: () => (data.resumeIsFile ? visit(data.resume) : go(data.resume)) },
    { id: "github", label: "GitHub profile", hint: "New tab", icon: "code", words: "source repositories", run: () => visit(data.github) },
    { id: "linkedin", label: "LinkedIn profile", hint: "New tab", icon: "degree", words: "social", run: () => visit(data.linkedin) },
    { id: "theme", label: `Switch to ${nextTheme} theme`, hint: "Setting", icon: "layers", words: "colour color mode dark light", stay: true, run: () => setTheme(nextTheme) },
    ...(cursor === "touch" ? [] : [{
      id: "cursor", label: cursor === "off" ? "Turn on the crystal cursor" : "Use the normal cursor", hint: "Setting", icon: "pin" as const, words: "mouse pointer animation effects", stay: true,
      run: () => setCursorEnabled(cursor === "off"),
    }]),
  ];
  const text = query.trim();
  const found = commands.filter((c) => matches(text, `${c.label} ${c.hint} ${c.words ?? ""}`));
  if (text && assistantConfigured) {
    found.push({
      id: "ask", label: `Ask the AI twin: “${text}”`, hint: "AI Studio", icon: "spark",
      run: async () => {
        const chat = import("@/components/assistant/use-chat");
        go("/ai-studio");
        (await chat).send(text);
      },
    });
  }
  const current = Math.min(active, found.length - 1);

  function run(command: Command | undefined) {
    if (!command) return;
    if (!command.stay) dialog.current?.close();
    void command.run();
  }
  function onKeyDown(e: ReactKeyboardEvent) {
    const moves: Record<string, number> = { ArrowDown: current + 1, ArrowUp: current - 1 };
    const next = moves[e.key];
    if (next !== undefined && found.length) {
      e.preventDefault();
      const index = (next + found.length) % found.length;
      setActive(index);
      document.getElementById(`command-${found[index]!.id}`)?.scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter" && !e.nativeEvent.isComposing) {
      e.preventDefault();
      run(found[current]);
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-label="Search and commands"
      onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}
      className="command-bar no-print m-0 mx-auto mt-[min(16vh,9rem)] w-[min(100%-2rem,38rem)] max-w-none overflow-clip rounded-3xl border border-violet/50 bg-surface p-0 text-text shadow-[0_30px_120px_-20px_var(--glow)] backdrop:bg-black/60 backdrop:backdrop-blur-[3px]"
    >
      <div className="flex items-center gap-3 border-b border-line px-5">
        <Icon name="search" className="text-violet-text" />
        <input
          autoFocus
          type="text"
          role="combobox"
          aria-label="Search pages, projects and commands"
          aria-expanded
          aria-controls="command-list"
          aria-autocomplete="list"
          aria-activedescendant={found[current] ? `command-${found[current].id}` : undefined}
          autoComplete="off"
          spellCheck={false}
          placeholder="Search or ask"
          value={query}
          onChange={(e) => { setQuery(e.target.value); setActive(0); setNote(""); }}
          onKeyDown={onKeyDown}
          className="h-16 min-w-0 flex-1 bg-transparent text-lg outline-none placeholder:text-muted"
        />
        <button type="button" onClick={() => dialog.current?.close()} className="rounded-lg border border-line px-2.5 py-1 text-sm text-muted hover:text-text">Close</button>
      </div>
      <ul id="command-list" role="listbox" aria-label="Results" className="max-h-[min(24rem,50vh)] overflow-y-auto p-2">
        {found.map((c, i) => (
          <li
            key={c.id}
            id={`command-${c.id}`}
            role="option"
            aria-selected={i === current}
            onPointerMove={() => { if (i !== current) setActive(i); }}
            onClick={() => run(c)}
            className="flex min-h-12 items-center gap-3.5 rounded-2xl px-3.5 py-2 text-text/85 aria-selected:bg-action aria-selected:text-white"
          >
            <Icon name={c.icon} />
            <span className="min-w-0 flex-1 truncate">{c.label}</span>
            <span className="max-w-[45%] shrink-0 truncate text-sm opacity-80">{c.hint}</span>
          </li>
        ))}
      </ul>
      {!found.length && <p className="px-5 pb-5 text-muted">Nothing matches. Try a project or page name.</p>}
      <p role="status" className={note ? "border-t border-line px-5 py-3 text-base text-violet-text" : "sr-only"}>{note}</p>
    </dialog>
  );
}
