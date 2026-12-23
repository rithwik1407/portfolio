"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { assistantConfigured, wakeAssistant } from "@/lib/api";

const Chat = dynamic(() => import("./chat").then((mod) => mod.Chat), { ssr: false });

/** The floating assistant on every page. The chat code is only downloaded when it is opened. */
export function AssistantDock() {
  const path = usePathname();
  const dialog = useRef<HTMLDialogElement>(null);
  const [openOn, setOpenOn] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const open = openOn === path; // following a source link closes the panel

  // Wake the server while the visitor reads, so it is ready by the first question.
  useEffect(() => {
    if (document.readyState === "complete") return wakeAssistant();
    addEventListener("load", wakeAssistant, { once: true });
    return () => removeEventListener("load", wakeAssistant);
  }, []);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  if (!assistantConfigured || path.startsWith("/ai-studio")) return null;
  return (
    <div className="no-print">
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => { wakeAssistant(); setLoaded(true); setOpenOn(path); }}
        className="fixed right-4 bottom-4 z-40 flex items-center gap-2.5 rounded-full bg-action py-3 pr-5 pl-4 text-base font-medium text-white shadow-[0_12px_40px_-10px_var(--glow)] md:right-7 md:bottom-7"
      >
        <svg viewBox="0 0 32 32" className="size-6" aria-hidden fill="none"><circle cx="16" cy="16" r="6" fill="#fff" /><ellipse cx="16" cy="16" rx="13" ry="5" stroke="#a5f3fc" strokeWidth="2" transform="rotate(-28 16 16)" /></svg>
        <span>Ask<span className="max-sm:sr-only"> my portfolio</span></span>
      </button>
      <dialog
        ref={dialog}
        aria-label="Bitfolio Intelligence"
        onClose={() => setOpenOn(null)}
        onClick={(e) => { if (e.target === e.currentTarget) setOpenOn(null); }}
        className="fixed inset-auto right-0 bottom-0 m-0 h-[min(44rem,92dvh)] w-full max-w-none overflow-clip rounded-t-3xl border border-line bg-surface text-text backdrop:bg-black/50 md:right-7 md:bottom-7 md:w-[30rem] md:rounded-3xl"
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between border-b border-line py-3 pr-3 pl-6">
            <h2 className="text-xl">Bitfolio Intelligence</h2>
            <button type="button" aria-label="Close" onClick={() => setOpenOn(null)} className="grid size-10 place-items-center rounded-full hover:bg-elevated">
              <svg viewBox="0 0 24 24" className="size-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
          </div>
          <div className="min-h-0 flex-1">{loaded && <Chat autoFocus />}</div>
        </div>
      </dialog>
    </div>
  );
}
