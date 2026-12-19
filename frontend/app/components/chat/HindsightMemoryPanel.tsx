"use client";

import { FormEvent, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { BrainCircuit, Database, Plus, Search, Sparkles } from "lucide-react";
import {
  getHindsightStatus,
  recallHindsight,
  reflectHindsight,
  retainHindsight,
  type HindsightMemoryItem,
  type HindsightStatusResponse,
} from "../../lib/apis";

export interface SessionMemoryState {
  bankId: string;
  recalled: HindsightMemoryItem[];
  reflection: string;
  retained: boolean;
}

export default function HindsightMemoryPanel({
  sessionMemory,
}: {
  sessionMemory?: SessionMemoryState | null;
}) {
  const [status, setStatus] = useState<HindsightStatusResponse | null>(null);
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<"recall" | "reflect">("reflect");
  const [loading, setLoading] = useState(false);
  const [manualItems, setManualItems] = useState<HindsightMemoryItem[]>([]);
  const [manualReflection, setManualReflection] = useState<string>("");
  const [note, setNote] = useState("");
  const [retainMsg, setRetainMsg] = useState<string | null>(null);

  useEffect(() => {
    getHindsightStatus()
      .then(setStatus)
      .catch(() => setStatus(null));
  }, []);

  async function handleQuery(e: FormEvent) {
    e.preventDefault();
    if (!query.trim() || loading) return;
    setLoading(true);
    try {
      if (mode === "recall") {
        const res = await recallHindsight(query.trim(), sessionMemory?.bankId);
        setManualItems(res.results);
      } else {
        const res = await reflectHindsight(query.trim(), sessionMemory?.bankId);
        setManualReflection(res.reflection);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleRetain(e: FormEvent) {
    e.preventDefault();
    if (!note.trim()) return;
    const res = await retainHindsight(note.trim(), ["operator-note"]);
    setRetainMsg(res.detail);
    setNote("");
    setTimeout(() => setRetainMsg(null), 3500);
  }

  const recalledList =
    manualItems.length > 0 ? manualItems : (sessionMemory?.recalled ?? []);
  const reflectionText =
    manualReflection || sessionMemory?.reflection || "";

  return (
    <div className="space-y-3 text-xs font-sans">
      {/* Hindsight Connection Status Card */}
      <div className="p-3 rounded-xl bg-surface-2/80 border border-border-1 space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-holo font-display font-bold text-xs">
            <BrainCircuit size={14} />
            Hindsight Memory
          </span>
          <span
            className={`px-2 py-0.5 rounded-full font-mono text-[10px] border ${
              status?.connected
                ? "bg-plasma/10 border-plasma/40 text-plasma"
                : "bg-amber/10 border-amber/40 text-amber"
            }`}
          >
            {status?.connected ? "CONNECTED" : "CONFIGURE"}
          </span>
        </div>
        <div className="text-[11px] font-mono text-chrome-dim truncate">
          Bank: {sessionMemory?.bankId || status?.bank_id || "sentinel-mesh-sre"}
        </div>
        {sessionMemory?.retained && (
          <div className="text-[11px] font-sans text-plasma">
            ✓ Latest incident retained into Hindsight bank
          </div>
        )}
        {status && !status.connected && (
          <p className="text-xs font-sans text-chrome-dim leading-relaxed">
            {status.message}
          </p>
        )}
      </div>

      {/* Interactive Recall / Reflect Query */}
      <form
        onSubmit={handleQuery}
        className="p-3 rounded-xl bg-surface-2/60 border border-border-1 space-y-2"
      >
        <div className="flex gap-1">
          {(["reflect", "recall"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`flex-1 py-1 rounded-lg text-[11px] font-display font-semibold uppercase transition-colors ${
                mode === m
                  ? "bg-holo text-void font-bold"
                  : "bg-surface-3 text-chrome-dim"
              }`}
            >
              {m}
            </button>
          ))}
        </div>

        <div className="flex gap-1.5">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Query Hindsight memory..."
            className="flex-1 bg-void/70 border border-border-1 rounded-lg px-2.5 py-1.5 text-xs font-chat text-chrome focus:outline-none focus:border-holo"
          />
          <button
            type="submit"
            disabled={loading}
            className="px-2.5 py-1.5 rounded-lg bg-holo/20 border border-holo/40 text-holo hover:bg-holo hover:text-void transition-colors"
          >
            <Search size={12} />
          </button>
        </div>
      </form>

      {/* Reflection Synthesis */}
      {reflectionText && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-3 rounded-xl bg-quantum/10 border border-quantum/35 space-y-1"
        >
          <div className="flex items-center gap-1.5 text-[11px] font-display uppercase text-quantum font-bold">
            <Sparkles size={11} />
            Hindsight Reflection
          </div>
          <p className="text-xs font-chat text-chrome leading-relaxed whitespace-pre-wrap">
            {reflectionText}
          </p>
        </motion.div>
      )}

      {/* Recalled Memories */}
      <div className="space-y-2">
        <div className="text-[11px] font-display font-bold uppercase tracking-wider text-chrome-dim flex items-center gap-1.5 px-1">
          <Database size={11} />
          Recalled Memories ({recalledList.length})
        </div>
        {recalledList.length > 0 ? (
          recalledList.map((item, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, x: 8 }}
              animate={{ opacity: 1, x: 0 }}
              className="p-2.5 rounded-xl bg-surface-2/70 border border-border-1 space-y-1"
            >
              <span className="inline-block font-mono text-[10px] uppercase px-1.5 py-0.5 rounded bg-holo/15 text-holo">
                {item.type}
              </span>
              <p className="text-xs font-chat text-chrome leading-relaxed">
                {item.text}
              </p>
            </motion.div>
          ))
        ) : (
          <p className="text-xs font-sans text-chrome-dim px-1">
            No memories recalled yet for this session.
          </p>
        )}
      </div>

      {/* Manual Retain Observation */}
      <form
        onSubmit={handleRetain}
        className="p-3 rounded-xl bg-surface-2/60 border border-border-1 space-y-2"
      >
        <div className="text-[11px] font-display font-bold uppercase text-plasma">
          Retain Operator Knowledge
        </div>
        <div className="flex gap-1.5">
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Save post-mortem fact to bank..."
            className="flex-1 bg-void/70 border border-border-1 rounded-lg px-2.5 py-1.5 text-xs font-chat text-chrome focus:outline-none focus:border-plasma"
          />
          <button
            type="submit"
            className="px-2.5 py-1.5 rounded-lg bg-plasma/20 border border-plasma/40 text-plasma hover:bg-plasma hover:text-void transition-colors"
          >
            <Plus size={12} />
          </button>
        </div>
        {retainMsg && <div className="text-[10px] text-plasma">{retainMsg}</div>}
      </form>
    </div>
  );
}
