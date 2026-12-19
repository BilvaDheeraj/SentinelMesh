"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Activity,
  ArrowRight,
  BrainCircuit,
  CheckCircle2,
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

interface ScenarioNode {
  name: string;
  tier: "Database" | "Cache" | "Queue" | "Service";
  status: "healthy" | "degraded" | "critical";
}

interface IncidentScenario {
  id: string;
  service: string;
  severity: "P0" | "P1" | "P2";
  incidentType: string;
  trigger: string;
  team: string;
  runbook: string;
  blastCount: number;
  command: string;
  upstream: ScenarioNode[];
  downstream: ScenarioNode[];
}

const incidentScenarios: IncidentScenario[] = [
  {
    id: "checkout",
    service: "checkout-service",
    severity: "P1",
    incidentType: "Latency Spike",
    trigger: "deploy v2.3.1 • timeout_ms: 800 → 250",
    team: "#checkout-squad",
    runbook: "RB-001",
    blastCount: 6,
    command: "kubectl rollout undo deploy/checkout-service",
    upstream: [
      { name: "mobile-bff", tier: "Service", status: "healthy" },
      { name: "api-gateway", tier: "Service", status: "degraded" },
    ],
    downstream: [
      { name: "payment-service", tier: "Service", status: "degraded" },
      { name: "redis-cache", tier: "Cache", status: "critical" },
      { name: "postgres-primary", tier: "Database", status: "healthy" },
    ],
  },
  {
    id: "payment",
    service: "payment-service",
    severity: "P1",
    incidentType: "Gateway Timeout",
    trigger: "Redis CPU 91% • connection pool saturated",
    team: "#payments-on-call",
    runbook: "RB-003",
    blastCount: 4,
    command: "kubectl scale deploy/payment-service --replicas=6",
    upstream: [
      { name: "api-gateway", tier: "Service", status: "degraded" },
      { name: "checkout-service", tier: "Service", status: "degraded" },
    ],
    downstream: [
      { name: "postgres-primary", tier: "Database", status: "healthy" },
      { name: "kafka-events", tier: "Queue", status: "degraded" },
    ],
  },
  {
    id: "inventory",
    service: "inventory-service",
    severity: "P1",
    incidentType: "Write Failure",
    trigger: "Post-release replica lock • v1.9.4",
    team: "#platform-alerts",
    runbook: "RB-001",
    blastCount: 3,
    command: "kubectl rollout status statefulset/postgres-replica",
    upstream: [
      { name: "api-gateway", tier: "Service", status: "healthy" },
      { name: "checkout-service", tier: "Service", status: "degraded" },
    ],
    downstream: [
      { name: "postgres-replica", tier: "Database", status: "critical" },
    ],
  },
];

const statusBadgeStyle: Record<
  ScenarioNode["status"],
  { dot: string; badge: string }
> = {
  healthy: {
    dot: "bg-plasma",
    badge: "text-plasma border-plasma/30 bg-plasma/10",
  },
  degraded: {
    dot: "bg-amber",
    badge: "text-amber border-amber/35 bg-amber/10",
  },
  critical: {
    dot: "bg-ember",
    badge: "text-ember border-ember/40 bg-ember/15",
  },
};

const simLines = [
  { t: 0, txt: "$ sentinel-mesh analyze --incident 'checkout latency spike'", tone: "text-plasma font-semibold" },
  { t: 350, txt: "> [orchestrator] session=sm-94f2 parallel-fanout=enabled", tone: "text-holo" },
  { t: 750, txt: "> [classifier] service=checkout-service severity=P1 (0.64s)", tone: "text-chrome" },
  { t: 1100, txt: "> [parallel] launching entity + graph + hindsight + web + ops + crew...", tone: "text-chrome-dim" },
  { t: 1500, txt: "> [ops_analyst] error_rate=12.4% p95=4.8s (in-process MCP)", tone: "text-amber" },
  { t: 1950, txt: "> [graph_analyzer] Neo4j blast_radius=6 nodes upstream=api-gateway", tone: "text-amber" },
  { t: 2350, txt: "> [hindsight_memory] recalled=3_incidents reflect=pool_exhaustion", tone: "text-quantum" },
  { t: 2750, txt: "> [web_intelligence] DuckDuckGo osint=2_matches", tone: "text-ember" },
  { t: 3150, txt: "> [root_cause_finder] cause='v2.3.1 connection pool exhaustion' conf=0.94", tone: "text-plasma" },
  { t: 3600, txt: "> [remediator] kubectl rollout undo deploy/checkout-service", tone: "text-plasma" },
  { t: 4000, txt: "> [hindsight_memory] retained=true bank=sentinel-mesh-sre", tone: "text-quantum" },
  { t: 4350, txt: "✓ Full 12-agent mission report streamed via SSE in ~11s", tone: "text-holo font-semibold" },
];

const stats = [
  { label: "Specialist Agents", target: 12, suffix: "+1", sub: "12 specialists + orchestrator" },
  { label: "Mean Triage Time", target: 12, prefix: "~", suffix: "s", sub: "parallel SSE pipeline" },
  { label: "RCA Confidence", target: 94, suffix: "%", sub: "Neo4j + Hindsight evidence" },
  { label: "Blast Radius Depth", target: 3, suffix: "-Hop", sub: "Neo4j transitive closure" },
];

const capabilities = [
  {
    icon: Workflow,
    title: "Dynamic Multi-Agent Routing",
    desc: "LangGraph-style async orchestrator routes state across 12 specialists and halts early on off-topic queries.",
    accent: "var(--holo)",
  },
  {
    icon: Network,
    title: "3-Hop Neo4j Blast Radius",
    desc: "Executes 9 Cypher queries mapping upstream callers, downstream databases, runbooks, and team Slack channels.",
    accent: "var(--amber)",
  },
  {
    icon: GitBranch,
    title: "GitHub MCP Correlation",
    desc: "Inspects recent commits, open pull requests, and failing CI runs directly inside the incident pipeline.",
    accent: "var(--plasma)",
  },
  {
    icon: Wrench,
    title: "Terraform IaC Drift Radar",
    desc: "Inspects Terraform workspaces, plan diffs, and apply runs to catch infra drift alongside app regressions.",
    accent: "var(--quantum)",
  },
  {
    icon: Activity,
    title: "Ops Inspector Telemetry",
    desc: "Parses stack traces, calculates window error rates, and formats on-call incident briefs via custom MCP.",
    accent: "var(--ember)",
  },
  {
    icon: Layers,
    title: "Multi-Format Evidence Intake",
    desc: "Converts PDF, DOCX, PPTX, XLSX, HTML, CSV, and logs into Markdown injected into all downstream agents.",
    accent: "var(--holo)",
  },
  {
    icon: Shield,
    title: "Guardrails & PII Scrubbing",
    desc: "Prompt-injection detection, length caps, and Presidio/regex PII redaction protect every turn before LLM calls.",
    accent: "var(--plasma)",
  },
  {
    icon: Cpu,
    title: "Runtime Provider Switching",
    desc: "Switch OpenAI, Anthropic, Google Gemini, or compatible endpoints live in Settings with zero rebuild.",
    accent: "var(--quantum)",
  },
  {
    icon: BrainCircuit,
    title: "Hindsight TEMPR Memory",
    desc: "Retains root causes and remediations in Hindsight banks and recalls + reflects across past incidents.",
    accent: "var(--holo)",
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
  const [scenarioIdx, setScenarioIdx] = useState<number>(0);
  const [inspectedNode, setInspectedNode] = useState<ScenarioNode | null>(null);
  const [visibleLines, setVisibleLines] = useState<number>(0);
  const [replayKey, setReplayKey] = useState<number>(0);
  const [category, setCategory] = useState<"all" | AgentCategory>("all");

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

  const activeScenario = incidentScenarios[scenarioIdx];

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

              <p className="text-base sm:text-[17px] font-sans text-chrome-dim leading-relaxed max-w-xl">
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
                  className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl glass-panel border border-border-2 text-[13px] font-sans font-semibold text-chrome hover:border-holo hover:text-holo transition-all"
                >
                  <Cpu size={15} />
                  Configure LLM & MCP
                </Link>
              </div>
            </motion.div>

            {/* HERO RIGHT: INTERACTIVE BLAST-RADIUS INSPECTOR + LIVE TELEMETRY */}
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.55, delay: 0.1 }}
              className="lg:col-span-6 space-y-4"
            >
              {/* Interactive Neo4j Service Blast-Radius Inspector */}
              <div className="border-beam glass-panel rounded-2xl p-4 sm:p-5 shadow-2xl space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-mono text-holo font-semibold">
                    <Network size={14} />
                    <span>LIVE SERVICE TOPOLOGY // 3-HOP BLAST RADIUS</span>
                  </div>
                  <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-ember/15 border border-ember/40 text-ember">
                    {activeScenario.severity} • {activeScenario.blastCount} NODES
                  </span>
                </div>

                {/* Clickable Incident Scenario Switcher */}
                <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-surface-2/90 border border-border-1">
                  {incidentScenarios.map((sc, idx) => {
                    const active = idx === scenarioIdx;
                    return (
                      <button
                        key={sc.id}
                        type="button"
                        onClick={() => {
                          setScenarioIdx(idx);
                          setInspectedNode(null);
                        }}
                        className={`relative py-1.5 px-2 rounded-lg text-[11px] font-mono transition-colors truncate ${
                          active
                            ? "text-void font-bold"
                            : "text-chrome-dim hover:text-chrome"
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="hero-scenario-pill"
                            transition={{
                              type: "spring",
                              stiffness: 380,
                              damping: 30,
                            }}
                            className="absolute inset-0 rounded-lg bg-gradient-to-r from-holo to-plasma"
                          />
                        )}
                        <span className="relative z-10">{sc.service}</span>
                      </button>
                    );
                  })}
                </div>

                {/* 3-Column Visual Topology Mesh (Upstream → Primary → Downstream) */}
                <div className="rounded-xl bg-surface-2/70 border border-border-1 p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
                  {/* Upstream Callers */}
                  <div className="space-y-2">
                    <div className="text-[10px] font-display font-bold uppercase tracking-wider text-chrome-dim">
                      Upstream Callers
                    </div>
                    {activeScenario.upstream.map((node) => {
                      const st = statusBadgeStyle[node.status];
                      return (
                        <motion.button
                          key={node.name}
                          type="button"
                          whileHover={{ x: 2 }}
                          onMouseEnter={() => setInspectedNode(node)}
                          onClick={() => setInspectedNode(node)}
                          className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-surface-1 border border-border-1 hover:border-holo/60 text-left transition-colors"
                        >
                          <span className="font-mono text-[11px] font-medium text-chrome truncate">
                            {node.name}
                          </span>
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${st.dot}`}
                          />
                        </motion.button>
                      );
                    })}
                  </div>

                  {/* Primary Impacted Service */}
                  <div className="flex flex-col items-center gap-2">
                    <div className="w-full h-[2px] rounded-full signal-stream-bar opacity-80" />
                    <motion.div
                      key={activeScenario.service}
                      initial={{ opacity: 0, scale: 0.94 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.25 }}
                      className="w-full rounded-xl p-3 bg-ember/10 border border-ember/45 text-center space-y-1.5 shadow-[0_0_24px_color-mix(in_srgb,var(--ember)_22%,transparent)]"
                    >
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-display font-bold uppercase tracking-wider text-ember">
                        <span className="w-2 h-2 rounded-full bg-ember animate-ping" />
                        Primary Root Node
                      </span>
                      <div className="font-mono text-xs font-bold text-chrome truncate">
                        {activeScenario.service}
                      </div>
                      <div className="font-sans text-[11px] font-medium text-chrome-dim">
                        {activeScenario.incidentType}
                      </div>
                      <div className="pt-1 border-t border-ember/25 flex items-center justify-center gap-2 text-[10px] font-mono text-chrome-dim">
                        <span>{activeScenario.team}</span>
                        <span>•</span>
                        <span className="text-holo">{activeScenario.runbook}</span>
                      </div>
                    </motion.div>
                    <div className="w-full h-[2px] rounded-full signal-stream-bar opacity-80" />
                  </div>

                  {/* Downstream Dependencies */}
                  <div className="space-y-2">
                    <div className="text-[10px] font-display font-bold uppercase tracking-wider text-chrome-dim">
                      Downstream Blast
                    </div>
                    {activeScenario.downstream.map((node) => {
                      const st = statusBadgeStyle[node.status];
                      return (
                        <motion.button
                          key={node.name}
                          type="button"
                          whileHover={{ x: -2 }}
                          onMouseEnter={() => setInspectedNode(node)}
                          onClick={() => setInspectedNode(node)}
                          className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-surface-1 border border-border-1 hover:border-holo/60 text-left transition-colors"
                        >
                          <div className="min-w-0">
                            <div className="font-mono text-[11px] font-medium text-chrome truncate">
                              {node.name}
                            </div>
                            <div className="font-sans text-[10px] text-chrome-dim">
                              {node.tier}
                            </div>
                          </div>
                          <span
                            className={`text-[9px] font-mono uppercase px-1.5 py-0.5 rounded border ${st.badge}`}
                          >
                            {node.status}
                          </span>
                        </motion.button>
                      );
                    })}
                  </div>
                </div>

                {/* Trigger + Recommended Remediation Footer */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-surface-2/80 border border-border-1 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <CheckCircle2 size={14} className="text-plasma shrink-0" />
                    <span className="font-sans text-chrome-dim truncate">
                      {inspectedNode
                        ? `Inspected ${inspectedNode.name} (${inspectedNode.tier}): ${inspectedNode.status.toUpperCase()}`
                        : activeScenario.trigger}
                    </span>
                  </div>
                  <code className="font-mono text-[11px] text-holo truncate">
                    {activeScenario.command}
                  </code>
                </div>
              </div>

              {/* Live Animated SSE Pipeline Telemetry Stream */}
              <div className="glass-panel rounded-2xl border border-border-2 overflow-hidden shadow-2xl">
                <div className="px-4 py-2.5 border-b border-border-1 bg-surface-2/85 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Terminal size={13} className="text-plasma" />
                    <span className="text-[11px] font-mono font-semibold text-chrome">
                      LIVE SSE AGENT TELEMETRY
                    </span>
                    <div className="flex items-end gap-0.5 h-3 ml-2">
                      <span className="w-0.5 h-full bg-holo eq-bar-1" />
                      <span className="w-0.5 h-full bg-plasma eq-bar-2" />
                      <span className="w-0.5 h-full bg-quantum eq-bar-3" />
                      <span className="w-0.5 h-full bg-holo eq-bar-4" />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReplayKey((k) => k + 1)}
                    className="inline-flex items-center gap-1 text-[11px] font-sans font-medium text-holo hover:text-plasma transition-colors"
                  >
                    <RotateCcw size={11} />
                    Replay
                  </button>
                </div>

                <div className="p-4 h-52 overflow-y-auto bg-surface-2/60 font-mono text-[11px] space-y-1.5">
                  {simLines.slice(0, visibleLines).map((line, i) => (
                    <motion.div
                      key={`${replayKey}-${i}`}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.2 }}
                      className={line.tone}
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
                whileHover={{ y: -5, scale: 1.015 }}
                className="futuristic-glow-hover glass-panel rounded-2xl p-5 border border-border-1 hover:border-holo/60 transition-all"
              >
                <div className="font-display text-3xl font-bold text-holo holo-text-glow">
                  <AnimatedStat
                    target={s.target}
                    prefix={s.prefix}
                    suffix={s.suffix}
                  />
                </div>
                <div className="text-sm font-display font-semibold text-chrome mt-1.5">
                  {s.label}
                </div>
                <div className="text-xs font-sans text-chrome-dim mt-0.5">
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
                  className={`relative px-3.5 py-1.5 rounded-lg text-xs font-sans font-medium transition-colors ${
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
                  whileHover={{ y: -6, scale: 1.015 }}
                  className="futuristic-glow-hover glass-panel rounded-2xl p-5 border border-border-1 hover:border-holo/65 transition-all group"
                >
                  <div className="flex items-center justify-between mb-3">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center transition-all group-hover:scale-110 group-hover:rotate-3"
                      style={{
                        background: `color-mix(in srgb, ${agent.color} 14%, transparent)`,
                        border: `1px solid color-mix(in srgb, ${agent.color} 42%, transparent)`,
                        boxShadow: `0 0 18px color-mix(in srgb, ${agent.color} 20%, transparent)`,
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
                  <p className="text-[13px] font-sans text-chrome-dim leading-relaxed">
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
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-holo/15 border border-holo/40 text-xs font-sans font-semibold text-holo hover:bg-holo hover:text-void transition-all"
              >
                <Play size={13} />
                Run Live Incident
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-[13px] font-sans font-medium">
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
                  whileHover={{ y: -3, scale: 1.02 }}
                  className="futuristic-glow-hover p-3.5 rounded-xl bg-surface-2/85 border border-border-1 hover:border-holo/60 flex items-center gap-2.5 transition-all"
                >
                  <motion.span
                    animate={{ scale: [1, 1.35, 1], opacity: [0.7, 1, 0.7] }}
                    transition={{
                      duration: 2.2,
                      repeat: Infinity,
                      delay: i * 0.25,
                    }}
                    className="w-2 h-2 rounded-full bg-holo shrink-0 shadow-[0_0_8px_var(--holo)]"
                  />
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
                whileHover={{ y: -5, scale: 1.015 }}
                className="futuristic-glow-hover glass-panel rounded-2xl p-5 border border-border-1 hover:border-holo/60 transition-all group"
              >
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center mb-3 transition-transform group-hover:scale-110"
                  style={{
                    background: `color-mix(in srgb, ${cap.accent} 14%, transparent)`,
                    border: `1px solid color-mix(in srgb, ${cap.accent} 40%, transparent)`,
                  }}
                >
                  <cap.icon size={18} style={{ color: cap.accent }} />
                </div>
                <h3 className="font-display font-semibold text-[15px] text-chrome mb-1.5">
                  {cap.title}
                </h3>
                <p className="text-[13px] font-sans text-chrome-dim leading-relaxed">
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
