"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Maximize2,
  SkipForward,
  X,
} from "lucide-react";

export type ExplainabilityEvent = {
  id: string;
  agent: string;
  step: string;
  status: string;
  detail: string;
  rawData: Record<string, unknown> | null;
  inputHint: string | null;
  outputHint: string | null;
  errorInfo: string | null;
};

function statusBadge(status: string) {
  switch (status) {
    case "complete":
      return {
        color: "text-plasma border-plasma/30 bg-plasma/10",
        icon: CheckCircle2,
      };
    case "running":
      return {
        color: "text-holo border-holo/40 bg-holo/10",
        icon: Clock,
      };
    case "skipped":
      return {
        color: "text-chrome-dim border-border-1 bg-surface-2",
        icon: SkipForward,
      };
    case "error":
      return {
        color: "text-ember border-ember/40 bg-ember/10",
        icon: AlertTriangle,
      };
    default:
      return {
        color: "text-amber border-amber/30 bg-amber/10",
        icon: Clock,
      };
  }
}

export function ExplainabilityModal({
  event,
  onClose,
}: {
  event: ExplainabilityEvent | null;
  onClose: () => void;
}) {
  return (
    <AnimatePresence>
      {event && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[90] flex items-center justify-center bg-void/80 backdrop-blur-md p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ type: "spring", stiffness: 360, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl max-h-[85vh] flex flex-col glass-panel border border-border-2 rounded-2xl overflow-hidden shadow-2xl"
          >
            <div className="px-5 py-4 border-b border-border-1 flex items-center justify-between bg-surface-2/80">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono uppercase tracking-wider text-holo">
                    {event.agent}
                  </span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full border border-border-2 text-chrome-dim">
                    {event.status}
                  </span>
                </div>
                <h3 className="font-display font-bold text-base text-chrome mt-0.5">
                  {event.step}
                </h3>
              </div>
              <button
                onClick={onClose}
                className="p-2 rounded-lg border border-border-1 text-chrome-dim hover:text-holo hover:border-holo transition-colors"
                aria-label="Close modal"
              >
                <X size={15} />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-sm font-sans">
              {event.detail && (
                <div className="p-3.5 rounded-xl bg-surface-2 border border-border-1">
                  <div className="text-[11px] font-display font-bold uppercase tracking-wider text-chrome-dim mb-1">
                    Description
                  </div>
                  <p className="font-sans text-sm text-chrome leading-relaxed">{event.detail}</p>
                </div>
              )}

              {event.inputHint && (
                <div className="p-3.5 rounded-xl bg-surface-2 border border-border-1">
                  <div className="text-[11px] font-display font-bold uppercase tracking-wider text-holo mb-1">
                    Input Payload
                  </div>
                  <p className="font-mono text-xs text-chrome-dim whitespace-pre-wrap break-words">
                    {event.inputHint}
                  </p>
                </div>
              )}

              {event.outputHint && (
                <div className="p-3.5 rounded-xl bg-surface-2 border border-plasma/25">
                  <div className="text-[11px] font-display font-bold uppercase tracking-wider text-plasma mb-1">
                    Output Summary
                  </div>
                  <p className="font-chat text-[13.5px] text-chrome leading-relaxed whitespace-pre-wrap break-words">
                    {event.outputHint}
                  </p>
                </div>
              )}

              {event.errorInfo && (
                <div className="p-3.5 rounded-xl bg-ember/10 border border-ember/40">
                  <div className="text-[11px] font-display font-bold uppercase tracking-wider text-ember mb-1">
                    Error Detail
                  </div>
                  <p className="font-mono text-xs text-ember whitespace-pre-wrap break-words">
                    {event.errorInfo}
                  </p>
                </div>
              )}

              {event.rawData && (
                <div>
                  <div className="text-[11px] font-display font-bold uppercase tracking-wider text-chrome-dim mb-1.5">
                    Raw Telemetry JSON
                  </div>
                  <pre className="p-4 rounded-xl bg-surface-2/90 border border-border-1 font-mono text-[11px] text-holo overflow-x-auto max-h-72">
                    {JSON.stringify(event.rawData, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function ExplainabilityCard({
  event,
  onOpen,
}: {
  event: ExplainabilityEvent;
  onOpen: (ev: ExplainabilityEvent) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const badge = statusBadge(event.status);
  const Icon = badge.icon;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: 16 }}
      animate={{ opacity: 1, x: 0 }}
      whileHover={{ x: 3 }}
      transition={{ duration: 0.25 }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={() => onOpen(event)}
      className="futuristic-glow-hover relative cursor-pointer rounded-xl border border-border-1 bg-surface-2/75 hover:border-holo/60 hover:bg-surface-3/85 p-3 transition-all group"
    >
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-mono ${badge.color}`}
          >
            <Icon
              size={10}
              className={event.status === "running" ? "animate-spin" : ""}
            />
            {event.status}
          </span>
          <span className="text-xs font-display font-bold text-chrome truncate">
            {event.agent}
          </span>
        </div>
        <Maximize2
          size={12}
          className="text-chrome-dim opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
        />
      </div>

      <div className="text-[11px] font-mono text-holo/90 mb-1 truncate">
        {event.step}
      </div>
      <p className="text-xs font-sans text-chrome-dim line-clamp-2 leading-relaxed">
        {event.outputHint || event.errorInfo || event.detail}
      </p>

      <AnimatePresence>
        {hovered && (event.inputHint || event.outputHint) && (
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            className="mt-2 pt-2 border-t border-border-1 text-[10px] font-mono text-chrome-dim space-y-1"
          >
            {event.inputHint && (
              <div className="truncate">
                <span className="text-holo">IN:</span> {event.inputHint}
              </div>
            )}
            {event.outputHint && (
              <div className="truncate">
                <span className="text-plasma">OUT:</span> {event.outputHint}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
