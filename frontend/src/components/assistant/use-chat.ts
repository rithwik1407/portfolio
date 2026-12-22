"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ask, loadSession, messageOf, type Final, type Source, type Step } from "@/lib/assistant";

export type Message = {
  id: number; role: "user" | "assistant"; text: string; sources: Source[]; steps: Step[]; result?: Final;
  interview?: { topicId: string; questionId: string } | null; error?: string;
};
const KEY = "bitfolio-chat";
const stored = {
  get: () => { try { return sessionStorage.getItem(KEY); } catch { return null; } },
  set: (id: string | null) => { try { if (id) sessionStorage.setItem(KEY, id); else sessionStorage.removeItem(KEY); } catch {} },
};

export function useChat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [busy, setBusy] = useState(false);
  const [slow, setSlow] = useState(false);
  const session = useRef<string | null>(null);
  const controller = useRef<AbortController | null>(null);
  const nextId = useRef(1);

  // Pick up the conversation from another page in the same tab.
  useEffect(() => {
    let live = true;
    const id = stored.get();
    if (id)
      loadSession(id).then(
        (s) => {
          if (!live || session.current) return;
          session.current = s.id;
          setMessages(s.messages.map((m) => ({ id: nextId.current++, role: m.role, text: m.content, sources: m.meta.sources, steps: [], interview: m.meta.interview })));
        },
        () => stored.set(null),
      );
    return () => {
      live = false;
      controller.current?.abort();
    };
  }, []);

  const send = useCallback(async (raw: string) => {
    const text = raw.trim();
    if (!text || controller.current) return;
    const abort = (controller.current = new AbortController());
    const id = (nextId.current += 2);
    setBusy(true);
    setMessages((all) => [...all, { id: id - 1, role: "user", text, sources: [], steps: [] }, { id, role: "assistant", text: "", sources: [], steps: [] }]);
    const update = (change: (m: Message) => Partial<Message>) => setMessages((all) => all.map((m) => (m.id === id ? { ...m, ...change(m) } : m)));
    const timer = setTimeout(() => setSlow(true), 5000);
    try {
      for await (const event of ask(text, session.current, abort.signal)) {
        clearTimeout(timer);
        setSlow(false);
        if (event.type === "step") update((m) => ({ steps: [...m.steps, event.step] }));
        else if (event.type === "token") update((m) => ({ text: m.text + event.text }));
        else {
          session.current = event.result.sessionId || null;
          stored.set(session.current);
          update(() => ({ text: event.result.answer, sources: event.result.sources, result: event.result, interview: event.result.interview }));
        }
      }
    } catch (error) {
      update(() => ({ error: abort.signal.aborted ? "Stopped." : messageOf(error) }));
    } finally {
      clearTimeout(timer);
      controller.current = null;
      setSlow(false);
      setBusy(false);
    }
  }, []);

  const stop = useCallback(() => controller.current?.abort(), []);
  const reset = useCallback(() => {
    controller.current?.abort();
    session.current = null;
    stored.set(null);
    setMessages([]);
  }, []);
  return { messages, busy, slow, send, stop, reset };
}
