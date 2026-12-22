"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import type { Architecture } from "@/lib/schema";
import { KINDS } from "./kinds";

const Diagram = dynamic(() => import("./architecture-diagram"), { ssr: false, loading: () => <Waiting /> });
const Waiting = () => <p className="grid h-full place-items-center text-muted">Loading the diagram</p>;

/** The interactive diagram loads when it is close to the screen. The same facts are always available as text. */
export function ArchitectureExplorer({ architecture, name }: { architecture: Architecture; name: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [flow, setFlow] = useState(0);
  const [step, setStep] = useState<number | null>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(([e]) => {
      if (e?.isIntersecting) {
        setNear(true);
        observer.disconnect();
      }
    }, { rootMargin: "400px" });
    if (box.current) observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  const steps = architecture.flows[flow]?.steps ?? [];
  const current = step === null ? null : steps[step];
  const node = architecture.nodes.find((n) => n.id === selected);
  const label = (id: string) => architecture.nodes.find((n) => n.id === id)?.label ?? id;
  const kinds = [...new Set(architecture.nodes.map((n) => n.kind))];
  const text = <TextVersion architecture={architecture} label={label} />;

  return (
    <div>
      <div className="grid gap-5 lg:grid-cols-[1fr_18rem]">
        <div ref={box} role="group" aria-label={`Architecture diagram of ${name}`} className="h-[34rem] overflow-clip rounded-3xl border border-line bg-bg md:h-[34rem]">
          <ErrorBoundary fallback={<p className="p-8 text-muted">The diagram couldn&apos;t be drawn here. The text version below has the same information.</p>}>
            {near ? (
              <Diagram architecture={architecture} selected={selected} activeEdges={current?.edges ?? null}
                onSelect={(id) => { setSelected(id); if (id) setStep(null); }} />
            ) : <Waiting />}
          </ErrorBoundary>
        </div>
        <div className="flex flex-col gap-6">
          <div aria-live="polite" className="glass min-h-52 rounded-3xl p-6">
            {node ? (
              <>
                <p className="text-meta" style={{ color: KINDS[node.kind].color }}>{KINDS[node.kind].label}</p>
                <h3 className="mt-1 text-2xl">{node.label}</h3>
                <p className="mt-1 font-mono text-meta text-muted">{node.tech}</p>
                <p className="mt-3 text-base">{node.description}</p>
              </>
            ) : current && step !== null ? (
              <>
                <p className="text-meta text-muted">Step {step + 1} of {steps.length}</p>
                <h3 className="mt-1 text-2xl">{current.title}</h3>
                <p className="mt-3 text-base">{current.detail}</p>
              </>
            ) : (
              <p className="text-base text-muted">Nothing selected yet. Choose a component in the diagram, or start a data flow below.</p>
            )}
          </div>
          <div>
            <h3 className="text-xl">Data flow</h3>
            {architecture.flows.length > 1 && (
              <div role="group" aria-label="Choose a data flow" className="mt-3 flex flex-wrap gap-2">
                {architecture.flows.map((f, i) => (
                  <button key={f.name} type="button" aria-pressed={i === flow} onClick={() => { setFlow(i); setStep(0); setSelected(null); }}
                    className="rounded-full border border-line px-3.5 py-1.5 text-base text-muted transition-colors aria-pressed:border-violet aria-pressed:text-text">{f.name}</button>
                ))}
              </div>
            )}
            {architecture.flows.length === 1 && <p className="mt-2 text-base text-muted">{architecture.flows[0]!.name}</p>}
            <div className="mt-4 flex gap-2">
              <StepButton disabled={!step} onClick={() => { setSelected(null); setStep((s) => Math.max(0, (s ?? 0) - 1)); }}>Previous</StepButton>
              <StepButton disabled={step === steps.length - 1} onClick={() => { setSelected(null); setStep((s) => (s === null ? 0 : s + 1)); }}>{step === null ? "Start" : "Next step"}</StepButton>
            </div>
          </div>
        </div>
      </div>
      <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-base text-muted">
        {kinds.map((k) => (
          <li key={k} className="flex items-center gap-2"><span aria-hidden className={`inline-block h-4 w-6 border-2 ${KINDS[k].shape}`} style={{ borderColor: KINDS[k].color }} />{KINDS[k].label}</li>
        ))}
      </ul>
      <details className="mt-6 text-base">
        <summary className="link inline cursor-pointer">Read the architecture as text</summary>
        {text}
      </details>
    </div>
  );
}

function StepButton(props: React.ComponentProps<"button">) {
  return <button type="button" className="rounded-full border border-line px-4 py-2 text-base transition-colors hover:border-violet disabled:opacity-40" {...props} />;
}

function TextVersion({ architecture: a, label }: { architecture: Architecture; label: (id: string) => string }) {
  return (
    <div className="mt-5 grid gap-10 text-muted md:grid-cols-2">
      <dl className="space-y-3">
        {a.nodes.map((n) => <div key={n.id}><dt className="font-medium text-text">{n.label} ({n.tech})</dt><dd>{n.description}</dd></div>)}
      </dl>
      <div>
        <h3 className="text-xl text-text">Connections</h3>
        <ul className="mt-2 space-y-1">{a.edges.map((e) => <li key={e.id}>{label(e.from)} to {label(e.to)}: {e.label}</li>)}</ul>
        {a.flows.map((f) => (
          <div key={f.name} className="mt-6">
            <h3 className="text-xl text-text">{f.name}</h3>
            <ol className="mt-2 list-decimal space-y-1 pl-5">{f.steps.map((s) => <li key={s.title}>{s.title}: {s.detail}</li>)}</ol>
          </div>
        ))}
      </div>
    </div>
  );
}
