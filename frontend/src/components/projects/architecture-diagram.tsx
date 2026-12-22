"use client";

import {
  Background, Controls, Handle, MarkerType, Panel, Position, ReactFlow, ReactFlowProvider, useReactFlow, type Edge, type Node, type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useMemo, useState } from "react";
import type { Architecture, NodeKind } from "@/lib/schema";
import { KINDS } from "./kinds";

type Data = { label: string; tech: string; kind: NodeKind; dim: boolean; lit: boolean };
type PartNode = Node<Data, "part">;
type Props = { architecture: Architecture; selected: string | null; activeEdges: string[] | null; onSelect: (id: string | null) => void };

const FIT = { padding: "28px", maxZoom: 1.1 } as const;
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function Part({ data, selected }: NodeProps<PartNode>) {
  const { color, shape } = KINDS[data.kind];
  const sides = [["l", Position.Left], ["r", Position.Right], ["t", Position.Top], ["b", Position.Bottom]] as const;
  return (
    <div
      className={`w-44 border-2 bg-surface px-3 py-3 text-center transition-[opacity,box-shadow] duration-300 ${shape} ${data.dim ? "opacity-35" : ""}`}
      style={{ borderColor: color, boxShadow: selected || data.lit ? `0 0 0 3px var(--glow), 0 0 32px var(--glow)` : undefined, background: data.kind === "ai" ? "color-mix(in oklab, var(--violet) 16%, var(--surface))" : undefined }}
    >
      {sides.map(([id, position]) => (
        <span key={id}>
          <Handle type="source" id={`s${id}`} position={position} isConnectable={false} className="!opacity-0" />
          <Handle type="target" id={`t${id}`} position={position} isConnectable={false} className="!opacity-0" />
        </span>
      ))}
      <span className="block font-display text-base leading-snug font-medium">{data.label}</span>
      <span className="mt-1 block font-mono text-[0.72rem] leading-snug text-muted">{data.tech}</span>
    </div>
  );
}
const nodeTypes = { part: Part };

type Place = { x: number; y: number };

/** Left to right on wide screens, top to bottom on narrow ones so the labels stay readable. */
const placer = (vertical: boolean) => (n: { col: number; row: number }): Place =>
  vertical ? { x: n.row * 200, y: n.col * 150 } : { x: n.col * 250, y: n.row * 190 };

/** Leaves and enters on the sides that face each other. */
function sidesFor(from: Place, to: Place, vertical: boolean) {
  const useVertical = vertical ? from.y !== to.y : from.x === to.x;
  if (useVertical) return from.y < to.y ? ["sb", "tt"] : ["st", "tb"];
  return from.x < to.x ? ["sr", "tl"] : ["sl", "tr"];
}

function Diagram({ architecture, selected, activeEdges, onSelect }: Props) {
  const flow = useReactFlow();
  const [vertical] = useState(() => matchMedia("(max-width: 40rem)").matches);

  const { nodes, edges } = useMemo(() => {
    const place = placer(vertical);
    const at = new Map(architecture.nodes.map((n) => [n.id, place(n)]));
    const active = new Set(activeEdges ?? architecture.edges.filter((e) => selected && (e.from === selected || e.to === selected)).map((e) => e.id));
    const focused = active.size > 0;
    const touched = new Set(architecture.edges.filter((e) => active.has(e.id)).flatMap((e) => [e.from, e.to]));
    const nodes: PartNode[] = architecture.nodes.map((n) => ({
      id: n.id, type: "part", position: place(n), selected: n.id === selected,
      data: { label: n.label, tech: n.tech, kind: n.kind, dim: focused && !touched.has(n.id), lit: activeEdges !== null && touched.has(n.id) },
      ariaLabel: `${n.label}, ${KINDS[n.kind].label}`,
    }));
    const still = reduced();
    const edges: Edge[] = architecture.edges.map((e) => {
      const on = active.has(e.id);
      const [sourceHandle, targetHandle] = sidesFor(at.get(e.from)!, at.get(e.to)!, vertical);
      const stroke = on ? "var(--cyan)" : "var(--muted)";
      return {
        id: e.id, source: e.from, target: e.to, sourceHandle, targetHandle, label: e.label, animated: on && !still, focusable: false,
        style: { stroke, strokeWidth: on ? 2.4 : 1.4, opacity: focused && !on ? 0.2 : 0.85 },
        labelStyle: { fill: "var(--text)", fontSize: 12, opacity: focused && !on ? 0.25 : 1 },
        labelBgStyle: { fill: "var(--bg)" }, labelBgPadding: [5, 3],
        markerEnd: { type: MarkerType.ArrowClosed, color: stroke, width: 16, height: 16 },
      };
    });
    return { nodes, edges };
  }, [architecture, selected, activeEdges, vertical]);

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      fitView
      fitViewOptions={FIT}
      minZoom={0.25}
      maxZoom={2}
      nodesDraggable={false}
      nodesConnectable={false}
      edgesFocusable={false}
      zoomOnScroll={false}
      preventScrolling={false}
      onNodeClick={(_, node) => onSelect(node.id === selected ? null : node.id)}
      onNodesChange={(changes) => {
        // Keyboard selection (Enter or Space on a focused node) arrives here.
        const chosen = architecture.nodes.find((n) => changes.getForNode(n.id).some((c) => c.type === "select" && c.selected));
        if (chosen && chosen.id !== selected) onSelect(chosen.id);
      }}
      onPaneClick={() => onSelect(null)}
      style={{ background: "transparent" }}
    >
      <Background gap={26} size={1} color="var(--line)" />
      <Controls showInteractive={false} showFitView={false} position="bottom-left" />
      <Panel position="top-right">
        <button type="button" className="glass rounded-full px-4 py-2 font-sans text-meta transition-colors hover:border-violet"
          onClick={() => { onSelect(null); void flow.fitView({ ...FIT, duration: reduced() ? 0 : 400 }); }}>
          Reset view
        </button>
      </Panel>
    </ReactFlow>
  );
}

export default function ArchitectureDiagram(props: Props) {
  return <ReactFlowProvider><Diagram {...props} /></ReactFlowProvider>;
}
