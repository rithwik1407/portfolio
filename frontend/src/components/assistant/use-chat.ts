"use client";

import { useEffect, useSyncExternalStore } from "react";
import { ask, ConnectionLost, loadSession, messageOf, type Final, type Source, type Step } from "@/lib/assistant";

export type Message = {
  id: number; role: "user" | "assistant"; text: string; sources: Source[]; steps: Step[]; result?: Final;
  interview?: { topicId: string; questionId: string } | null; error?: string;
};
type State = { messages: Message[]; busy: boolean; slow: boolean };
type Pending = { requestId: string; text: string; session: string | null };

/**
 * The conversation lives outside React, so it survives moving between pages, and a question that is still being
 * answered is kept in this tab's storage, so it survives a reload or the phone closing the connection. Asking again
 * with the same request id makes the server replay the answer it already has.
 */
const EMPTY: State = { messages: [], busy: false, slow: false };
const SLOW_AFTER = 5000;
const ATTEMPTS = 5;
const AWAY = 2500; // hidden for longer than this: assume the phone froze the connection

let state = EMPTY;
let session: string | null = null;
let running: { user: AbortController; attempt: AbortController } | null = null;
let restored = false;
let nextId = 1;
const listeners = new Set<() => void>();

function set(change: Partial<State>) {
  state = { ...state, ...change };
  listeners.forEach((notify) => notify());
}
const store = {
  read(key: string) { try { return sessionStorage.getItem(key); } catch { return null; } },
  write(key: string, value: string | null) { try { if (value) sessionStorage.setItem(key, value); else sessionStorage.removeItem(key); } catch {} },
};
const SESSION = "bitfolio-chat";
const PENDING = "bitfolio-pending";

function remember(id: string | null) {
  session = id;
  store.write(SESSION, id);
}

/** Resolves when the page is in front again, or at once if it already is. */
const visible = () =>
  new Promise<void>((resolve) => {
    if (!document.hidden) return resolve();
    const check = () => {
      if (document.hidden) return;
      document.removeEventListener("visibilitychange", check);
      resolve();
    };
    document.addEventListener("visibilitychange", check);
  });
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function run(pending: Pending) {
  const user = new AbortController();
  const current = (running = { user, attempt: new AbortController() });
  store.write(PENDING, JSON.stringify(pending));
  const id = (nextId += 2);
  const blank = { text: "", sources: [], steps: [], error: undefined };
  set({ busy: true, messages: [...state.messages, { id: id - 1, role: "user", text: pending.text, sources: [], steps: [] }, { id, role: "assistant", ...blank }] });
  const update = (change: (m: Message) => Partial<Message>) => {
    if (running === current) set({ messages: state.messages.map((m) => (m.id === id ? { ...m, ...change(m) } : m)) });
  };
  user.signal.addEventListener("abort", () => current.attempt.abort());

  let hiddenAt = 0;
  const onVisibility = () => {
    if (document.hidden) hiddenAt = Date.now();
    else if (hiddenAt && Date.now() - hiddenAt > AWAY) current.attempt.abort(); // reconnect and replay
  };
  document.addEventListener("visibilitychange", onVisibility);

  try {
    for (let attempt = 1; ; attempt++) {
      current.attempt = new AbortController();
      const timer = setTimeout(() => running === current && set({ slow: true }), SLOW_AFTER);
      try {
        update(() => blank);
        for await (const event of ask(pending, current.attempt.signal)) {
          clearTimeout(timer);
          if (state.slow) set({ slow: false });
          if (event.type === "step") update((m) => ({ steps: [...m.steps, event.step] }));
          else if (event.type === "token") update((m) => ({ text: m.text + event.text }));
          else {
            if (running === current) remember(event.result.sessionId || null);
            update(() => ({ text: event.result.answer, sources: event.result.sources, result: event.result, interview: event.result.interview }));
          }
        }
        return;
      } catch (error) {
        const interrupted = current.attempt.signal.aborted || error instanceof ConnectionLost;
        if (user.signal.aborted || !interrupted || attempt >= ATTEMPTS) throw error;
        await visible();
        await pause(400 * attempt);
        if (user.signal.aborted) throw error;
      } finally {
        clearTimeout(timer);
      }
    }
  } catch (error) {
    update(() => ({ error: user.signal.aborted ? "Stopped." : messageOf(error) }));
  } finally {
    document.removeEventListener("visibilitychange", onVisibility);
    if (running === current) {
      running = null;
      store.write(PENDING, null);
      set({ busy: false, slow: false });
    }
  }
}

function readPending(): Pending | null {
  try {
    const value = JSON.parse(store.read(PENDING) ?? "null") as Partial<Pending> | null;
    return value?.requestId && value.text ? { requestId: value.requestId, text: value.text, session: value.session ?? null } : null;
  } catch {
    return null;
  }
}

/** After a reload: show the saved conversation, then pick up a question that was still being answered. */
async function restore() {
  if (restored) return;
  restored = true;
  const pending = readPending();
  const id = store.read(SESSION);
  if (id) {
    try {
      const saved = await loadSession(id);
      if (running || state.messages.length) return;
      session = saved.id;
      set({ messages: saved.messages.map((m) => ({ id: nextId++, role: m.role, text: m.content, sources: m.meta.sources, steps: [], interview: m.meta.interview })) });
    } catch (error) {
      if (!(error instanceof ConnectionLost)) store.write(SESSION, null);
    }
  }
  if (!pending || running) return;
  if (state.messages.at(-2)?.text === pending.text) store.write(PENDING, null); // it finished while we were away
  else void run(pending);
}

export function send(raw: string) {
  const text = raw.trim();
  if (text && !running) void run({ requestId: crypto.randomUUID(), text, session });
}
const stop = () => running?.user.abort();
function reset() {
  const old = running;
  running = null;
  old?.user.abort();
  store.write(PENDING, null);
  remember(null);
  set(EMPTY);
}

const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => void listeners.delete(notify);
};

export function useChat() {
  const current = useSyncExternalStore(subscribe, () => state, () => EMPTY);
  useEffect(() => void restore(), []);
  return { ...current, send, stop, reset };
}
