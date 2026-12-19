"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  CheckCircle2,
  GitBranch,
  HelpCircle,
  Network,
  Settings,
  Terminal,
  Workflow,
} from "lucide-react";
import NavBar from "../components/NavBar";
import PageFooter from "../components/PageFooter";
import { AGENT_CATALOG } from "../lib/agentsMeta";

const sections = [
  {
    title: "Start an incident",
    icon: Terminal,
    text: "Open Command Console, paste symptoms, include service names, timestamps, deployment IDs, or attach PDF/DOCX/CSV/log evidence.",
  },
  {
    title: "Dynamic agent toggles",
    icon: Workflow,
    text: "Core triage & reasoning agents remain locked; optional scanners (GitHub, Terraform, Web, Ops Inspector, CrewAI) can be toggled live per turn.",
  },
  {
    title: "Connect GitHub & Terraform MCP",
    icon: GitBranch,
    text: "Set tokens and default repo/workspace in Settings so Repo Scanner and Terraform Scanner correlate code commits and IaC drift.",
  },
  {
    title: "Explore Blast Radius Graph",
    icon: Network,
    text: "Switch to the Blast Graph tab in the right drawer to interactively pan and zoom the Neo4j upstream/downstream dependency map.",
  },
];

const checklist = [
  "SentinelMesh FastAPI backend is reachable from NEXT_PUBLIC_API_URL.",
  "LLM provider and API key are configured in Settings (OpenAI, Anthropic, or Google).",
  "Neo4j is seeded (python -m app.db.neo4j_seed) for live topology traversal.",
  "Include service name and approximate failure window for highest RCA confidence.",
  "Validate generated kubectl/rollback actions before applying to production.",
];

export default function HelpPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <NavBar variant="inner" />
      <main className="flex-1 max-w-6xl mx-auto w-full px-6 py-12 pt-24 space-y-10">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-holo/30 bg-holo/10 text-xs font-mono text-holo mb-4">
            <HelpCircle size={13} />
            OPERATOR FIELD MANUAL
          </div>
          <h1 className="font-display text-4xl font-bold mb-3">
            SentinelMesh Documentation
          </h1>
          <p className="text-sm sm:text-base font-sans text-chrome-dim max-w-2xl leading-relaxed">
            Reference guide for running incident triage across all 12 specialist
            agents, MCP connectors, and the Neo4j blast-radius graph.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {sections.map((s, i) => (
            <motion.section
              key={s.title}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              whileHover={{ y: -4, scale: 1.01 }}
              className="futuristic-glow-hover glass-panel rounded-2xl p-6 border border-border-1 hover:border-holo/60 transition-all"
            >
              <s.icon size={20} className="text-holo mb-3" />
              <h2 className="font-display font-bold text-base mb-1.5">
                {s.title}
              </h2>
              <p className="text-sm font-sans text-chrome-dim leading-relaxed">
                {s.text}
              </p>
            </motion.section>
          ))}
        </div>

        <section className="glass-panel rounded-2xl p-6 border border-border-1">
          <div className="flex items-center gap-2 mb-4">
            <Settings size={17} className="text-plasma" />
            <h2 className="font-display font-bold text-lg">
              Pre-Flight Checklist
            </h2>
          </div>
          <div className="space-y-2.5">
            {checklist.map((item) => (
              <div key={item} className="flex items-start gap-2.5">
                <CheckCircle2
                  size={15}
                  className="text-plasma mt-1 shrink-0"
                />
                <p className="text-sm font-sans text-chrome-dim leading-relaxed">{item}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="glass-panel rounded-2xl p-6 border border-border-1">
          <h2 className="font-display font-bold text-lg mb-4">
            Agent Roster Reference (13 Nodes)
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm font-sans">
            {AGENT_CATALOG.map((a) => (
              <div
                key={a.key}
                className="p-3.5 rounded-xl bg-surface-2/70 border border-border-1 flex items-start gap-3"
              >
                <a.icon
                  size={16}
                  style={{ color: a.color }}
                  className="mt-0.5 shrink-0"
                />
                <div>
                  <div className="font-display font-bold text-chrome">{a.name}</div>
                  <div className="font-sans text-chrome-dim text-[13px] leading-relaxed mt-0.5">
                    {a.role}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <div className="flex flex-wrap gap-3">
          <Link
            href="/chat"
            className="holo-shimmer futuristic-glow-hover px-5 py-3 rounded-xl bg-gradient-to-r from-holo to-plasma text-void font-display font-bold text-xs"
          >
            Open Command Console
          </Link>
          <Link
            href="/settings"
            className="px-5 py-3 rounded-xl border border-border-2 text-chrome-dim font-sans font-medium text-xs hover:border-holo hover:text-holo"
          >
            Configure Settings
          </Link>
        </div>
      </main>
      <PageFooter />
    </div>
  );
}
