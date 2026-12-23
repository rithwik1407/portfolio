"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Step } from "@/lib/assistant";
import { Answer } from "./answer";
import { useChat, type Message } from "./use-chat";

const EXAMPLES = [
  "Explain the architecture of Morning Pulse AI",
  "Which project demonstrates his agentic AI skills?",
  "Compare his backend and frontend experience",
  "Summarise his technical achievements",
];

export function Chat({ autoFocus = false }: { autoFocus?: boolean }) {
  const { messages, busy, slow, send, stop, reset } = useChat();
  const [draft, setDraft] = useState("");
  const log = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  useEffect(() => { if (autoFocus) input.current?.focus(); }, [autoFocus]);
  useEffect(() => {
    const el = log.current;
    // Follow new text only while the reader is already near the end.
    if (el && el.scrollHeight - el.scrollTop - el.clientHeight < 220) el.scrollTop = el.scrollHeight;
  }, [messages]);

  function submit(text: string) {
    if (busy || !text.trim()) return;
    send(text);
    setDraft("");
    requestAnimationFrame(() => { if (log.current) log.current.scrollTop = log.current.scrollHeight; });
  }
  const last = messages.at(-1);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div ref={log} className="min-h-0 flex-1 space-y-7 overflow-y-auto p-5 md:p-7" tabIndex={0} role="region" aria-label="Conversation">
        {messages.length === 0 && (
          <div>
            <p className="max-w-[52ch] text-base text-muted">Ask about projects, skills, background or achievements. Answers use verified portfolio data only, and cite it.</p>
            <ul className="mt-5 space-y-2.5">
              {EXAMPLES.map((q) => <li key={q}><Suggestion onClick={() => submit(q)}>{q}</Suggestion></li>)}
            </ul>
          </div>
        )}
        {messages.map((m) => (m.role === "user" ? (
          <p key={m.id} className="ml-auto w-fit max-w-[85%] rounded-3xl rounded-br-md bg-action px-5 py-3 text-base break-words text-white"><span className="sr-only">You asked: </span>{m.text}</p>
        ) : <Reply key={m.id} message={m} pending={busy && m === last} slow={slow} />))}
        {!busy && last?.result && (
          <ul aria-label="Follow-up questions" className="flex flex-wrap gap-2.5">
            {last.result.followUps.map((q) => <li key={q}><Suggestion onClick={() => submit(q)}>{q}</Suggestion></li>)}
          </ul>
        )}
      </div>
      <p className="sr-only" role="status">{busy ? "Working on an answer" : last?.role === "assistant" ? last.error ?? last.text.replace(/\[\d+\]|\*\*/g, "") : ""}</p>
      <form className="border-t border-line p-4" onSubmit={(e) => { e.preventDefault(); submit(draft); }}>
        <div className="flex items-end gap-2.5 rounded-3xl border border-line bg-bg p-2 pl-4 focus-within:border-violet">
          <label className="sr-only" htmlFor="chat-input">Your question</label>
          <textarea
            id="chat-input"
            ref={input}
            rows={1}
            maxLength={600}
            value={draft}
            placeholder="Ask a question"
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                submit(draft);
              }
            }}
            className="field-sizing-content max-h-32 min-h-10 flex-1 resize-none bg-transparent py-2 text-base leading-6 outline-none placeholder:text-muted"
          />
          {busy
            ? <button type="button" onClick={stop} className="rounded-full border border-line px-4 py-2 text-base">Stop</button>
            : <button type="submit" disabled={!draft.trim()} className="rounded-full bg-action px-5 py-2 text-base font-medium text-white disabled:opacity-45">Ask</button>}
        </div>
        {messages.length > 0 && <button type="button" onClick={reset} className="mt-2.5 ml-4 text-meta text-muted underline underline-offset-4 hover:text-text">Start a new conversation</button>}
      </form>
    </div>
  );
}

function Suggestion(props: React.ComponentProps<"button">) {
  return <button type="button" className="rounded-2xl border border-line px-4 py-2 text-left text-base transition-colors hover:border-violet" {...props} />;
}

function Reply({ message: m, pending, slow }: { message: Message; pending: boolean; slow: boolean }) {
  return (
    <div className="max-w-[68ch] text-base">
      {pending && !m.text && <Progress steps={m.steps} slow={slow} />}
      {m.text && <Answer text={m.text} sources={m.sources} />}
      {m.error && <p className="border-l-2 border-note pl-4">{m.error}</p>}
      {m.interview && <p className="mt-4"><Link className="link" href={`/ai-studio?tab=interview&topic=${m.interview.topicId}&question=${m.interview.questionId}`}>Answer it in the simulator</Link></p>}
      {m.result && (
        <div className="mt-4 space-y-2 text-meta text-muted">
          {m.sources.length > 0 && (
            <p>Sources: {m.sources.map((s, i) => <span key={s.n}>{i > 0 && ", "}<Link href={s.url} className="link">{s.title}</Link></span>)}</p>
          )}
          {m.result.partial && <p>Part of the portfolio couldn&apos;t be read, so this answer may be incomplete.</p>}
          <details>
            <summary className="cursor-pointer">How this answer was made</summary>
            <ol className="mt-2 space-y-1 border-l border-line pl-4 font-mono text-[0.78rem]">
              {m.steps.map((s, i) => <li key={i}>{s.label}: {s.action}{s.detail && `, ${s.detail}`}{s.ms >= 100 && ` (${(s.ms / 1000).toFixed(1)} s)`}{s.status === "failed" && " (failed)"}</li>)}
            </ol>
            <p className="mt-2">{m.result.mode === "model" ? "Written by a language model, then checked against the sources." : "Quoted directly from verified portfolio text."} {(m.result.latencyMs / 1000).toFixed(1)} seconds.</p>
          </details>
        </div>
      )}
    </div>
  );
}

function Progress({ steps, slow }: { steps: Step[]; slow: boolean }) {
  const last = steps.at(-1);
  return (
    <div className="flex items-center gap-3 text-muted">
      <span aria-hidden className="size-2.5 shrink-0 animate-pulse rounded-full bg-violet" />
      <p>{last ? `${last.label}: ${last.action}` : slow ? "The assistant was asleep and is starting, which can take a minute. You can keep browsing: the answer will be here when you come back." : "Sending your question"}</p>
    </div>
  );
}
