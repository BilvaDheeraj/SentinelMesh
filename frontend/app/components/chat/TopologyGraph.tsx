"use client";

import { useMemo } from "react";
import ReactFlow, {
  Background,
  Controls,
  Edge,
  MarkerType,
  MiniMap,
  Node,
  Position,
} from "reactflow";
import "reactflow/dist/style.css";
import { Network } from "lucide-react";

export interface GraphContextPayload {
  affected_services?: string[];
  upstream_services?: string[];
  downstream_services?: string[];
  blast_radius_count?: number;
  graph_summary?: string;
}

const statusAccent = (role: "primary" | "upstream" | "downstream") => {
  if (role === "primary") {
    return {
      border: "#ff3b5c",
      bg: "rgba(255, 59, 92, 0.16)",
      glow: "0 0 18px rgba(255, 59, 92, 0.4)",
    };
  }
  if (role === "upstream") {
    return {
      border: "#ffb020",
      bg: "rgba(255, 176, 32, 0.14)",
      glow: "0 0 14px rgba(255, 176, 32, 0.25)",
    };
  }
  return {
    border: "#00f0ff",
    bg: "rgba(0, 240, 255, 0.12)",
    glow: "0 0 14px rgba(0, 240, 255, 0.25)",
  };
};

export default function TopologyGraph({
  primaryService,
  graphContext,
}: {
  primaryService?: string | null;
  graphContext?: GraphContextPayload | null;
}) {
  const { nodes, edges } = useMemo(() => {
    const upstream = graphContext?.upstream_services ?? [];
    const downstream = graphContext?.downstream_services ?? [];
    const primary = primaryService || graphContext?.affected_services?.[0];

    if (!primary && upstream.length === 0 && downstream.length === 0) {
      return { nodes: [] as Node[], edges: [] as Edge[] };
    }

    const centerName = primary || "affected-service";
    const builtNodes: Node[] = [];
    const builtEdges: Edge[] = [];

    const pStyle = statusAccent("primary");
    builtNodes.push({
      id: `primary:${centerName}`,
      position: { x: 220, y: 150 },
      sourcePosition: Position.Right,
      targetPosition: Position.Left,
      data: { label: `${centerName} (PRIMARY)` },
      style: {
        background: pStyle.bg,
        border: `1.5px solid ${pStyle.border}`,
        boxShadow: pStyle.glow,
        color: "#eef6ff",
        borderRadius: 10,
        padding: "8px 14px",
        fontSize: 11,
        fontFamily: "var(--font-jetbrains-mono), monospace",
        fontWeight: 700,
      },
    });

    upstream.forEach((u, i) => {
      const style = statusAccent("upstream");
      const id = `up:${u}`;
      builtNodes.push({
        id,
        position: { x: 20, y: 40 + i * 75 },
        sourcePosition: Position.Right,
        targetPosition: Position.Left,
        data: { label: u },
        style: {
          background: style.bg,
          border: `1px solid ${style.border}`,
          boxShadow: style.glow,
          color: "#eef6ff",
          borderRadius: 8,
          padding: "6px 12px",
          fontSize: 11,
          fontFamily: "var(--font-jetbrains-mono), monospace",
        },
      });
      builtEdges.push({
        id: `e:${id}->primary`,
        source: id,
        target: `primary:${centerName}`,
        animated: true,
        style: { stroke: "#ffb020", strokeWidth: 1.8 },
        markerEnd: { type: MarkerType.ArrowClosed, color: "#ffb020" },
      });
    });

    downstream.forEach((d, i) => {
      const style = statusAccent("downstream");
      const id = `down:${d}`;
      builtNodes.push({
        id,
        position: { x: 450, y: 30 + i * 70 },
        sourcePosition: Position.Right,
        targetPosition: Position.Left,
        data: { label: d },
        style: {
          background: style.bg,
          border: `1px solid ${style.border}`,
          boxShadow: style.glow,
          color: "#eef6ff",
          borderRadius: 8,
          padding: "6px 12px",
          fontSize: 11,
          fontFamily: "var(--font-jetbrains-mono), monospace",
        },
      });
      builtEdges.push({
        id: `e:primary->${id}`,
        source: `primary:${centerName}`,
        target: id,
        animated: true,
        style: { stroke: "#00f0ff", strokeWidth: 1.8 },
        markerEnd: { type: MarkerType.ArrowClosed, color: "#00f0ff" },
      });
    });

    return { nodes: builtNodes, edges: builtEdges };
  }, [primaryService, graphContext]);

  if (nodes.length === 0) {
    return (
      <div className="h-full min-h-[280px] flex flex-col items-center justify-center text-center p-6 border border-dashed border-border-1 rounded-xl">
        <Network size={28} className="text-holo/60 mb-3 animate-pulse" />
        <p className="text-xs font-mono text-chrome-dim">
          Run an incident analysis to render the live Neo4j blast-radius graph.
        </p>
      </div>
    );
  }

  return (
    <div className="h-[340px] w-full rounded-xl overflow-hidden border border-border-1 bg-void/70">
      <ReactFlow nodes={nodes} edges={edges} fitView>
        <Background gap={18} size={1} color="rgba(0, 240, 255, 0.12)" />
        <Controls />
        <MiniMap
          nodeColor={(n) =>
            n.id.startsWith("primary:")
              ? "#ff3b5c"
              : n.id.startsWith("up:")
                ? "#ffb020"
                : "#00f0ff"
          }
          maskColor="rgba(4, 6, 14, 0.7)"
        />
      </ReactFlow>
    </div>
  );
}
