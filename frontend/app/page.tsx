"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Activity,
  ArrowRight,
  BrainCircuit,
  Cpu,
  GitBranch,
  Layers,
  Network,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Terminal,
  Workflow,
  Wrench,
} from "lucide-react";
import NavBar from "./components/NavBar";
import PageFooter from "./components/PageFooter";
import { AGENT_CATALOG, type AgentCategory } from "./lib/agentsMeta";

type AnimeInstance = { pause: () => void };
type AnimeStatic = { (params: Record<string, unknown>): AnimeInstance };

const graphNodes = [
  { id: "mobile", x: 60, y: 120, label: "mobile-bff", status: "healthy" },
  { id: "api", x: 185, y: 120, label: "api-gateway", status: "degraded" },
  { id: "checkout", x: 330, y: 55, label: "checkout-svc", status: "critical" },
  { id: "payment", x: 480, y: 55, label: "payment-svc", status: "degraded" },
  { id: "redis", x: 330, y: 185, label: "redis-cache", status: "degraded" },
  { id: "postgres", x: 520, y: 185, label: "postgres-db", status: "healthy" },
];

const graphEdges: [string, string][] = [
  ["mobile", "api"],
  ["api", "checkout"],
  ["checkout", "payment"],
  ["checkout", "redis"],
  ["payment", "postgres"],
  ["redis", "postgres"],
];

const nodeStatusColor: Record<string, string> = {
  healthy: "#00ff9d",
  degraded: "#ffb020",
  critical: "#ff3b5c",
};

const simLines = [
  { t: 0, txt: "$ sentinel-mesh analyze --incident 'checkout latency spike'", color: "#00ff9d" },
  { t: 400, txt: "> [orchestrator] session=sm-94f2 pipeline=12-agents", color: "#00f0ff" },
  { t: 850, txt: "> [classifier] service=checkout-service severity=P1 conf=0.96", color: "#eef6ff" },
  { t: 1300, txt: "> [entity_extractor] deploy=v2.3.1 metric=p95_latency", color: "#eef6ff" },
  { t: 1650, txt: "> [hindsight_memory] recall=3_prior_incidents reflect=pool_regression", color: "#8b5cf6" },
  { t: 2050, txt: "> [repo_scanner] commit=9f32c1 author=payments-ci", color: "#ffb020" },
  { t: 2200, txt: "> [terraform_scanner] drift=timeout_ms workspace=prod-us", color: "#8b5cf6" },
  { t: 2650, txt: "> [graph_analyzer] blast_radius=5 upstream=api-gateway", color: "#ffb020" },
  { t: 3100, txt: "> [web_intelligence] cve_match=0 provider_outage=false", color: "#ff3b5c" },
  { t: 3550, txt: "> [ops_analyst] error_rate=12.4% p95=4.8s cpu=91%", color: "#ffb020" },
  { t: 4000, txt: "> [crew_intelligence] synthesis=complete citations=3", color: "#00f0ff" },
  { t: 4500, txt: "> [root_cause_finder] cause='pool exhaustion + v2.3.1 drift' conf=0.94", color: "#00ff9d" },
  { t: 5000, txt: "> [remediator] kubectl rollout undo deploy/checkout --to-revision=41", color: "#00ff9d" },
  { t: 5250, txt: "> [hindsight_memory] retain=incident_fingerprint bank=sentinel-mesh-sre", color: "#8b5cf6" },
  { t: 5550, txt: "✓ Mission report streamed via SSE in 5.5s", color: "#00f0ff" },
];

const stats = [
  { label: "Specialist Agents", target: 12, suffix: "+1", sub: "12 specialists + orchestrator" },
  { label: "Mean Triage Time", target: 30, prefix: "< ", suffix: "s", sub: "real-time SSE telemetry" },
  { label: "RCA Confidence", target: 94, suffix: "%", sub: "graph + MCP evidence" },
  { label: "Blast Radius Depth", target: 3, suffix: "-Hop", sub: "Neo4j transitive closure" },
];

const capabilities = [
  {
    icon: Workflow,
    title: "Dynamic Multi-Agent Routing",
    desc: "LangGraph-style async orchestrator routes state across 12 specialists and halts early on off-topic queries.",
    accent: "#00f0ff",
  },
  {
    icon: Network,
    title: "3-Hop Neo4j Blast Radius",
    desc: "Executes 9 Cypher queries mapping upstream callers, downstream databases, runbooks, and team Slack channels.",
    accent: "#ffb020",
  },
  {
    icon: GitBranch,
    title: "GitHub MCP Correlation",
    desc: "Inspects recent commits, open pull requests, and failing CI runs directly inside the incident pipeline.",
    accent: "#00ff9d",
  },
  {
    icon: Wrench,
    title: "Terraform IaC Drift Radar",
    desc: "Inspects Terraform workspaces, plan diffs, and apply runs to catch infra drift alongside app regressions.",
    accent: "#8b5cf6",
  },
  {
    icon: Activity,
    title: "Ops Inspector Telemetry",
    desc: "Parses stack traces, calculates window error rates, and formats on-call incident briefs via custom MCP.",
    accent: "#ff3b5c",
  },
  {
    icon: Layers,
    title: "Multi-Format Evidence Intake",
    desc: "Converts PDF, DOCX, PPTX, XLSX, HTML, CSV, and logs into Markdown injected into all downstream agents.",
    accent: "#00f0ff",
  },
  {
    icon: Shield,
    title: "Guardrails & PII Scrubbing",
    desc: "Prompt-injection detection, length caps, and Presidio/regex PII redaction protect every turn before LLM calls.",
    accent: "#00ff9d",
  },
  {
    icon: Cpu,
    title: "Runtime Provider Switching",
    desc: "Switch OpenAI, Anthropic, Google Gemini, or compatible endpoints live in Settings with zero rebuild.",
    accent: "#c084fc",
  },
  {
    icon: BrainCircuit,
    title: "Hindsight TEMPR Memory",
    desc: "Retains root causes and remediations in Hindsight banks and recalls + reflects across past incidents.",
    accent: "#00f0ff",
  },
];

function AnimatedStat({
  target,
  prefix = "",
  suffix = "",
}: {
  target: number;
  prefix?: string;
  suffix?: string;
}) {
  const [val, setVal] = useState(0);
  useEffect(() => {
    let frame = 0;
    const totalFrames = 36;
    const id = setInterval(() => {
      frame += 1;
      const progress = Math.min(1, frame / totalFrames);
      const eased = 1 - Math.pow(1 - progress, 3);
      setVal(Math.round(target * eased));
      if (frame >= totalFrames) clearInterval(id);
    }, 28);
    return () => clearInterval(id);
  }, [target]);
  return (
    <span>
      {prefix}
      {val}
      {suffix}
    </span>
  );
}

export default function HomePage() {
  const svgRef = useRef<SVGSVGElement>(null);
  const [hoveredNode, setHoveredNode] = useState<string | null>(null);
  const [visibleLines, setVisibleLines] = useState<number>(0);
  const [replayKey, setReplayKey] = useState<number>(0);
  const [category, setCategory] = useState<"all" | AgentCategory>("all");

  // Anime.js neural graph animation
  useEffect(() => {
    let mounted = true;
    let instance: AnimeInstance | null = null;

    (async () => {
      const mod = await import("animejs");
      if (!mounted) return;
      const anime = (mod.default ?? mod) as unknown as AnimeStatic;

      anime({
        targets: ".mesh-edge",
        strokeDashoffset: [240, 0],
        easing: "easeInOutSine",
        duration: 1300,
        delay: (_el: unknown, i: number) => i * 130,
      });

      anime({
        targets: ".mesh-node",
        scale: [0.6, 1],
        opacity: [0, 1],
        easing: "easeOutElastic(1, .6)",
        duration: 900,
        delay: (_el: unknown, i: number) => 200 + i * 110,
      });

      instance = anime({
        targets: ".mesh-packet",
        opacity: [0, 1, 0],
        scale: [0.7, 1.35, 0.7],
        duration: 2200,
        delay: (_el: unknown, i: number) => i * 280,
        loop: true,
        easing: "easeInOutQuad",
      });
    })();

    return () => {
      mounted = false;
      instance?.pause();
    };
  }, []);

  // Terminal replay timer
  useEffect(() => {
    setVisibleLines(0);
    const timers = simLines.map((line, idx) =>
      setTimeout(() => setVisibleLines(idx + 1), line.t),
    );
    return () => timers.forEach(clearTimeout);
  }, [replayKey]);

  const filteredAgents =
    category === "all"
      ? AGENT_CATALOG
      : AGENT_CATALOG.filter((a) => a.category === category);

  const activeNodeObj = graphNodes.find((n) => n.id === hoveredNode);

  return (
    <div className="min-h-screen flex flex-col">
      <NavBar variant="home" />

      <main className="flex-1 pt-24 pb-20">
        {/* HERO SECTION */}
        <section className="max-w-7xl mx-auto px-6 pt-8 pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="lg:col-span-6 space-y-6"
            >
              <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full glass-panel border border-holo/30 text-xs font-mono text-holo">
                <span className="w-2 h-2 rounded-full bg-plasma animate-ping" />
                AUTONOMOUS SRE MESH // 12 AGENTS + HINDSIGHT MEMORY
              </div>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.06]">
                Resolve Cloud Outages at{" "}
                <span className="bg-gradient-to-r from-holo via-plasma to-quantum bg-clip-text text-transparent holo-text-glow">
                  Neural Speed.
                </span>
              </h1>

              <p className="text-sm sm:text-base font-mono text-chrome-dim leading-relaxed max-w-xl">
                SentinelMesh coordinates 12 specialist AI agents over live SSE —
                traversing Neo4j blast-radius graphs, scanning GitHub &
                Terraform MCP, analyzing telemetry, and streaming verified
                remediation plans.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  href="/chat"
                  className="holo-shimmer inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-gradient-to-r from-holo to-plasma text-void font-display font-bold text-sm shadow-[0_0_28px_rgba(0,240,255,0.35)] hover:shadow-[0_0_38px_rgba(0,255,157,0.55)] transition-all hover:scale-[1.02]"
                >
                  <Sparkles size={16} />
                  LAUNCH COMMAND CONSOLE
                  <ArrowRight size={16} />
                </Link>

                <Link
                  href="/settings"
                  className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl glass-panel border border-border-2 text-xs font-mono text-chrome hover:border-holo hover:text-holo transition-all"
                >
                  <Cpu size={15} />
                  Configure LLM & MCP
                </Link>
              </div>
            </motion.div>

            {/* HERO RIGHT: INTERACTIVE HOLOGRAPHIC SERVICE GRAPH + LIVE TERMINAL */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.65, delay: 0.1 }}
              className="lg:col-span-6 space-y-4"
            >
              {/* Topology HUD */}
              <div className="border-beam glass-panel rounded-2xl p-4 shadow-2xl">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2 text-xs font-mono text-holo">
                    <Network size={14} />
                    <span>LIVE SERVICE TOPOLOGY // 3-HOP BLAST RADIUS</span>
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-ember/15 border border-ember/40 text-ember">
                    {activeNodeObj
                      ? `${activeNodeObj.label}: ${activeNodeObj.status.toUpperCase()}`
                      : "HOVER NODE TO INSPECT"}
                  </span>
                </div>

                <svg
                  ref={svgRef}
                  viewBox="0 0 600 240"
                  className="w-full h-52 rounded-xl bg-void/70 border border-border-1"
                >
                  <defs>
                    <filter id="glow">
                      <feGaussianBlur stdDeviation="3.5" result="coloredBlur" />
                      <feMerge>
                        <feMergeNode in="coloredBlur" />
                        <feMergeNode in="SourceGraphic" />
                      </feMerge>
                    </filter>
                  </defs>

                  {graphEdges.map(([fromId, toId], i) => {
                    const a = graphNodes.find((n) => n.id === fromId)!;
                    const b = graphNodes.find((n) => n.id === toId)!;
                    const midX = (a.x + b.x) / 2;
                    const midY = (a.y + b.y) / 2;
                    return (
                      <g key={`${fromId}-${toId}`}>
                        <line
                          x1={a.x}
                          y1={a.y}
                          x2={b.x}
                          y2={b.y}
                          stroke="rgba(0, 240, 255, 0.35)"
                          strokeWidth="1.8"
                          strokeDasharray="240"
                          className="mesh-edge"
                        />
                        <circle
                          cx={midX}
                          cy={midY}
                          r="3.2"
                          fill={i % 2 === 0 ? "#00f0ff" : "#00ff9d"}
                          filter="url(#glow)"
                          className="mesh-packet"
                        />
                      </g>
                    );
                  })}

                  {graphNodes.map((n) => {
                    const color = nodeStatusColor[n.status];
                    const isHover = hoveredNode === n.id;
                    return (
                      <g
                        key={n.id}
                        transform={`translate(${n.x}, ${n.y})`}
                        className="mesh-node cursor-pointer"
                        onMouseEnter={() => setHoveredNode(n.id)}
                        onMouseLeave={() => setHoveredNode(null)}
                      >
                        <circle
                          r={isHover ? 24 : 19}
                          fill={`${color}18`}
                          stroke={color}
                          strokeWidth={isHover ? 2.4 : 1.5}
                          filter="url(#glow)"
                        />
                        <circle r="5" fill={color} />
                        <text
                          y="34"
                          textAnchor="middle"
                          fill="#eef6ff"
                          fontSize="10"
                          fontFamily="monospace"
                        >
                          {n.label}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* Live Animated Telemetry Stream Terminal */}
              <div className="glass-panel rounded-2xl border border-border-2 overflow-hidden shadow-2xl">
                <div className="px-4 py-2.5 border-b border-border-1 bg-surface-2/80 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Terminal size={13} className="text-plasma" />
                    <span className="text-[11px] font-mono text-chrome">
                      SSE PIPELINE TELEMETRY
                    </span>
                    <div className="flex items-end gap-0.5 h-3 ml-2">
                      <span className="w-0.5 h-full bg-holo eq-bar-1" />
                      <span className="w-0.5 h-full bg-plasma eq-bar-2" />
                      <span className="w-0.5 h-full bg-quantum eq-bar-3" />
                      <span className="w-0.5 h-full bg-holo eq-bar-4" />
                    </div>
                  </div>
                  <button
                    onClick={() => setReplayKey((k) => k + 1)}
                    className="inline-flex items-center gap-1 text-[10px] font-mono text-holo hover:text-plasma transition-colors"
                  >
                    <RotateCcw size={11} />
                    Replay
                  </button>
                </div>

                <div className="p-4 h-56 overflow-y-auto bg-void/85 font-mono text-[11px] space-y-1.5">
                  {simLines.slice(0, visibleLines).map((line, i) => (
                    <motion.div
                      key={`${replayKey}-${i}`}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.2 }}
                      style={{ color: line.color }}
                    >
                      {line.txt}
                    </motion.div>
                  ))}
                  {visibleLines < simLines.length && (
                    <span className="inline-block w-2 h-3.5 bg-holo animate-pulse" />
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* ANIMATED KPI STRIP */}
        <section className="max-w-7xl mx-auto px-6 py-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {stats.map((s, idx) => (
              <motion.div
                key={s.label}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.08 }}
                whileHover={{ y: -4 }}
                className="glass-panel rounded-2xl p-5 border border-border-1 hover:border-holo/50 transition-all"
              >
                <div className="font-display text-3xl font-bold text-holo holo-text-glow">
                  <AnimatedStat
                    target={s.target}
                    prefix={s.prefix}
                    suffix={s.suffix}
                  />
                </div>
                <div className="text-xs font-mono font-semibold text-chrome mt-1">
                  {s.label}
                </div>
                <div className="text-[11px] font-mono text-chrome-dim mt-0.5">
                  {s.sub}
                </div>
              </motion.div>
            ))}
          </div>
        </section>

        {/* 12-AGENT CONSTELLATION MATRIX */}
        <section id="constellation" className="max-w-7xl mx-auto px-6 py-14">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div>
              <div className="text-xs font-mono text-holo uppercase tracking-widest mb-2">
                AGENT ARCHITECTURE
              </div>
              <h2 className="font-display text-3xl font-bold">
                12 Specialist Agents + Central Orchestrator
              </h2>
            </div>

            <div className="flex flex-wrap gap-1.5 glass-panel p-1.5 rounded-xl border border-border-1">
              {(
                [
                  ["all", "All (13)"],
                  ["orchestration", "Orchestrator"],
                  ["intake", "Intake"],
                  ["intelligence", "Intelligence"],
                  ["reasoning", "Reasoning"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setCategory(key)}
                  className={`relative px-3 py-1.5 rounded-lg text-xs font-mono transition-colors ${
                    category === key
                      ? "text-void font-bold"
                      : "text-chrome-dim hover:text-chrome"
                  }`}
                >
                  {category === key && (
                    <motion.span
                      layoutId="agent-filter-pill"
                      transition={{ type: "spring", stiffness: 400, damping: 30 }}
                      className="absolute inset-0 rounded-lg bg-gradient-to-r from-holo to-plasma"
                    />
                  )}
                  <span className="relative z-10">{label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredAgents.map((agent, idx) => {
              const Icon = agent.icon;
              return (
                <motion.div
                  key={agent.key}
                  layout
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: Math.min(idx * 0.04, 0.3) }}
                  whileHover={{ y: -5, scale: 1.01 }}
                  className="glass-panel rounded-2xl p-5 border border-border-1 hover:border-holo/60 transition-all group"
                >
                  <div className="flex items-center justify-between mb-3">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center transition-transform group-hover:scale-110"
                      style={{
                        background: `${agent.color}18`,
                        border: `1px solid ${agent.color}55`,
                      }}
                    >
                      <Icon size={18} style={{ color: agent.color }} />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-surface-2 border border-border-1 text-chrome-dim">
                        {agent.badge}
                      </span>
                      {agent.required && (
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-plasma/10 border border-plasma/30 text-plasma">
                          CORE
                        </span>
                      )}
                    </div>
                  </div>
                  <h3 className="font-display font-bold text-base text-chrome mb-1.5">
                    {agent.name}
                  </h3>
                  <p className="text-xs font-mono text-chrome-dim leading-relaxed">
                    {agent.role}
                  </p>
                </motion.div>
              );
            })}
          </div>
        </section>

        {/* ORCHESTRATION CHOREOGRAPHY + CAPABILITIES */}
        <section id="orchestration" className="max-w-7xl mx-auto px-6 py-12">
          <div className="border-beam glass-panel rounded-3xl p-8 mb-12">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
              <div>
                <div className="text-xs font-mono text-plasma uppercase tracking-widest mb-1">
                  EXECUTION FLOW
                </div>
                <h2 className="font-display text-2xl font-bold">
                  Real-Time Pipeline Choreography
                </h2>
              </div>
              <Link
                href="/chat"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-holo/15 border border-holo/40 text-xs font-mono text-holo hover:bg-holo hover:text-void transition-all"
              >
                <Play size={13} />
                Run Live Incident
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs font-mono">
              {[
                "1. Guardrails & Document Intake",
                "2. Classifier + Entity Extractor",
                "3. Repo, Terraform & Neo4j Graph",
                "4. Web, Ops MCP & CrewAI Synthesis",
                "5. Root Cause Causal Chain",
                "6. Actionable Remediator Plan",
                "7. Conversationalist Narrative",
                "8. SSE Trace & Persistence",
              ].map((step, i) => (
                <motion.div
                  key={step}
                  initial={{ opacity: 0, x: -10 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.05 }}
                  className="p-3.5 rounded-xl bg-surface-2/80 border border-border-1 flex items-center gap-2.5"
                >
                  <span className="w-2 h-2 rounded-full bg-holo shrink-0" />
                  <span className="text-chrome">{step}</span>
                </motion.div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {capabilities.map((cap, i) => (
              <motion.div
                key={cap.title}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.05 }}
                whileHover={{ y: -4 }}
                className="glass-panel rounded-2xl p-5 border border-border-1 hover:border-border-2 transition-all"
              >
                <cap.icon
                  size={20}
                  style={{ color: cap.accent }}
                  className="mb-3"
                />
                <h3 className="font-display font-semibold text-sm text-chrome mb-1.5">
                  {cap.title}
                </h3>
                <p className="text-xs font-mono text-chrome-dim leading-relaxed">
                  {cap.desc}
                </p>
              </motion.div>
            ))}
          </div>
        </section>
      </main>

      <PageFooter />
    </div>
  );
}
