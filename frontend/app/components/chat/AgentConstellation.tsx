"use client";

import { motion } from "framer-motion";
import { Lock } from "lucide-react";
import { AGENT_CATALOG } from "../../lib/agentsMeta";

export type AgentRunState = "idle" | "running" | "complete" | "skipped" | "error";

export default function AgentConstellation({
  enabledAgents,
  onToggleAgent,
  agentStates,
  hasAttachments,
}: {
  enabledAgents: string[];
  onToggleAgent: (key: string) => void;
  agentStates: Record<string, AgentRunState>;
  hasAttachments: boolean;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between px-1 mb-2">
        <span className="text-[10px] font-mono uppercase tracking-widest text-chrome-dim">
          Neural Agent Mesh ({enabledAgents.length}/13 active)
        </span>
      </div>

      <div className="grid grid-cols-1 gap-1.5">
        {AGENT_CATALOG.map((agent) => {
          const Icon = agent.icon;
          const isDoc = Boolean(agent.docOnly);
          const isEnabled = isDoc
            ? hasAttachments
            : enabledAgents.includes(agent.key);
          const runState = agentStates[agent.key] ?? "idle";

          const ringColor =
            runState === "running"
              ? "#00f0ff"
              : runState === "complete"
                ? "#00ff9d"
                : runState === "error"
                  ? "#ff3b5c"
                  : agent.color;

          return (
            <motion.div
              key={agent.key}
              layout
              whileHover={{ x: 2 }}
              className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border transition-all ${
                runState === "running"
                  ? "border-holo/60 bg-holo/10 shadow-[0_0_16px_rgba(0,240,255,0.18)]"
                  : runState === "complete"
                    ? "border-plasma/35 bg-plasma/5"
                    : isEnabled
                      ? "border-border-1 bg-surface-2/60"
                      : "border-border-1/40 bg-surface-1/30 opacity-55"
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className="relative w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                  style={{
                    background: `${ringColor}1a`,
                    border: `1px solid ${ringColor}55`,
                  }}
                >
                  {runState === "running" && (
                    <motion.span
                      animate={{ scale: [1, 1.45, 1], opacity: [0.8, 0, 0.8] }}
                      transition={{ duration: 1.3, repeat: Infinity }}
                      className="absolute inset-0 rounded-lg border border-holo"
                    />
                  )}
                  <Icon size={13} style={{ color: ringColor }} />
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-mono font-semibold text-chrome truncate">
                      {agent.name}
                    </span>
                    <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-surface-3 text-chrome-dim">
                      {agent.badge}
                    </span>
                  </div>
                  <p className="text-[10px] font-mono text-chrome-dim truncate">
                    {runState !== "idle"
                      ? `status: ${runState}`
                      : agent.statusHint}
                  </p>
                </div>
              </div>

              {agent.required || isDoc ? (
                <span
                  title={
                    isDoc
                      ? "Auto-activated when files are attached"
                      : "Core required agent"
                  }
                  className="p-1 text-chrome-dim/70"
                >
                  <Lock size={11} />
                </span>
              ) : (
                <button
                  type="button"
                  role="switch"
                  aria-checked={isEnabled}
                  aria-label={`Toggle ${agent.name}`}
                  onClick={() => onToggleAgent(agent.key)}
                  className={`relative w-8 h-4.5 rounded-full transition-colors p-0.5 ${
                    isEnabled ? "bg-plasma/80" : "bg-surface-3"
                  }`}
                >
                  <motion.span
                    layout
                    transition={{ type: "spring", stiffness: 500, damping: 32 }}
                    className={`block w-3.5 h-3.5 rounded-full bg-void shadow ${
                      isEnabled ? "ml-auto" : "ml-0"
                    }`}
                  />
                </button>
              )}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
