"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { answerInterview, messageOf, startInterview, type InterviewResult, type InterviewState } from "@/lib/assistant";

type Topic = { id: string; name: string };

export function Interview({ topics, initial }: { topics: Topic[]; initial?: { topic: string; question?: string } }) {
  const [state, setState] = useState<InterviewState | null>(null);
  const [result, setResult] = useState<InterviewResult | null>(null);
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const suggested = topics.find((t) => t.id === initial?.topic);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
      requestAnimationFrame(() => heading.current?.focus());
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }
  const start = (topic: string, question?: string) => run(async () => {
    setState(await startInterview(topic, question));
    setResult(null);
    setAnswer("");
  });

  if (!state)
    return (
      <div className="p-6 md:p-10">
        <h2 className="text-3xl">Technical interview simulator</h2>
        <p className="mt-3 max-w-[56ch] text-muted">Three questions, from easier to harder. After each answer you see which key points you covered and a model answer.</p>
        {suggested && initial?.question && <Button className="mt-7" disabled={busy} onClick={() => start(suggested.id, initial.question)}>Continue with the {suggested.name} question</Button>}
        <h3 className="mt-8 text-xl">Choose a topic</h3>
        <ul className="mt-4 flex flex-wrap gap-3">
          {topics.map((t) => <li key={t.id}><Button variant="secondary" disabled={busy} onClick={() => start(t.id)}>{t.name}</Button></li>)}
        </ul>
        <p role="alert" className="mt-5 text-note">{error}</p>
      </div>
    );

  const finished = result && !result.nextQuestion;
  return (
    <div className="p-6 md:p-10">
      <p className="text-muted">{state.topic}, question {state.number} of {state.total}, {state.question.level}</p>
      <h2 ref={heading} tabIndex={-1} className="mt-2 max-w-[30ch] text-[clamp(1.5rem,1.2rem+1.2vw,2.1rem)] outline-none">{state.question.question}</h2>
      {!result ? (
        <form className="mt-6" onSubmit={(e) => {
          e.preventDefault();
          void run(async () => setResult(await answerInterview(state.sessionId, state.question.id, answer)));
        }}>
          <label htmlFor="answer" className="font-medium">Your answer</label>
          <textarea id="answer" rows={7} maxLength={3000} value={answer} onChange={(e) => setAnswer(e.target.value)} className="mt-2 w-full rounded-2xl border border-line bg-bg p-4 text-base outline-none focus:border-violet" />
          <Button type="submit" className="mt-4" disabled={busy || !answer.trim()}>{busy ? "Checking your answer" : "Check my answer"}</Button>
        </form>
      ) : (
        <div className="mt-6 max-w-[68ch] space-y-6 text-base">
          <p>{result.feedback.comment}</p>
          <div className="grid gap-6 sm:grid-cols-2">
            <Points title="Covered" items={result.feedback.covered} empty="None yet" />
            <Points title="Missing" items={result.feedback.missed} empty="Nothing" />
          </div>
          <div><h3 className="text-xl">Model answer</h3><p className="mt-2 text-muted">{result.feedback.modelAnswer}</p></div>
          {result.feedback.method === "keywords" && <p className="text-meta text-muted">Checked by looking for key terms, so a correct answer in other words can be missed.</p>}
          {finished ? (
            <div className="border-t border-line pt-6">
              <p className="font-display text-2xl">You covered {result.coveredTotal} of {result.pointsTotal} key points.</p>
              <Button className="mt-5" onClick={() => { setState(null); setResult(null); }}>Choose another topic</Button>
            </div>
          ) : (
            <Button onClick={() => {
              setState({ ...state, number: result.number + 1, question: result.nextQuestion! });
              setResult(null);
              setAnswer("");
              requestAnimationFrame(() => heading.current?.focus());
            }}>Next question</Button>
          )}
        </div>
      )}
      <p role="alert" className="mt-4 text-note">{error}</p>
    </div>
  );
}

function Points({ title, items, empty }: { title: string; items: string[]; empty: string }) {
  return (
    <div>
      <h3 className="text-xl">{title}</h3>
      {items.length ? <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">{items.map((i) => <li key={i}>{i}</li>)}</ul> : <p className="mt-2 text-muted">{empty}</p>}
    </div>
  );
}
