"use client";

import {
  ChangeEvent,
  FormEvent,
  KeyboardEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import ReactMarkdown from "react-markdown";
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BrainCircuit,
  CheckCircle2,
  Cpu,
  ExternalLink,
  FileText,
  History,
  Network,
  Paperclip,
  Plus,
  Send,
  Shield,
  Sparkles,
  Square,
  Trash2,
  X,
} from "lucide-react";
import {
  deleteChat,
  getAccessToken,
  getChatMessages,
  listChats,
  streamIncident,
  uploadDocuments,
  type StreamEvent,
  type WebCitation,
} from "../lib/apis";
import {
  DEFAULT_ENABLED_AGENT_KEYS,
  DOCUMENT_ONLY_AGENT_KEYS,
  REQUIRED_AGENT_KEYS,
} from "../lib/agentsMeta";
import AgentConstellation, {
  type AgentRunState,
} from "../components/chat/AgentConstellation";
import {
  ExplainabilityCard,
  ExplainabilityModal,
  type ExplainabilityEvent,
} from "../components/chat/ExplainabilityDrawer";
import TopologyGraph, {
  type GraphContextPayload,
} from "../components/chat/TopologyGraph";
import HindsightMemoryPanel, {
  type SessionMemoryState,
} from "../components/chat/HindsightMemoryPanel";

type StructuredIncidentSummary = {
  service?: string;
  severity?: string;
  rootCause?: string;
  remediationSteps?: string[];
  rollbackSteps?: string[];
  escalationPaths?: Array<{ team?: string; channel?: string; role?: string }>;
  runbookReferences?: string[];
  timeline?: string[];
  blastRadiusCount?: number;
};

type Message = {
  role: "user" | "assistant";
  content: string;
  isIncidentRelevant?: boolean;
  citations?: WebCitation[];
  attachments?: string[];
  structured?: StructuredIncidentSummary;
};

type ChatSessionLocal = {
  id: string;
  title: string;
  createdAt: string;
  backendSessionId: string | null;
  messages: Message[];
  explainabilityEvents: ExplainabilityEvent[];
  graphContext: GraphContextPayload | null;
  primaryService: string | null;
  memoryState: SessionMemoryState | null;
};

type Attachment = {
  filename: string;
  markdown: string;
  characters: number;
};

const STORAGE_KEY = "sentinel_mesh_sessions_v1";

const starterPrompts = [
  "Checkout latency is spiking after deployment v2.3.1. Error rate is 12%.",
  "Payment service is timing out and Redis CPU is above 90%.",
  "Inventory writes are failing after the latest release. Find likely blast radius.",
];

function createWelcomeSession(): ChatSessionLocal {
  return {
    id: crypto.randomUUID(),
    title: "New incident",
    createdAt: new Date().toISOString(),
    backendSessionId: null,
    messages: [
      {
        role: "assistant",
        content:
          "SentinelMesh is armed and ready. Describe a production incident or attach logs/documents (`PDF, DOCX, PPTX, XLSX, HTML, MD, CSV, TXT, LOG`) — all 12 specialist agents will stream live triage, Neo4j blast radius, root cause, and remediation.",
      },
    ],
    explainabilityEvents: [],
    graphContext: null,
    primaryService: null,
    memoryState: null,
  };
}

function loadLocalSessions(): ChatSessionLocal[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [createWelcomeSession()];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return [createWelcomeSession()];
    }
    return parsed;
  } catch {
    return [createWelcomeSession()];
  }
}

export default function ChatPage() {
  const [sessions, setSessions] = useState<ChatSessionLocal[]>([]);
  const [activeId, setActiveId] = useState<string>("");
  const [input, setInput] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [enabledAgents, setEnabledAgents] = useState<string[]>(
    DEFAULT_ENABLED_AGENT_KEYS,
  );
  const [agentStates, setAgentStates] = useState<Record<string, AgentRunState>>(
    {},
  );
  const [leftTab, setLeftTab] = useState<"agents" | "sessions">("agents");
  const [rightTab, setRightTab] = useState<"trace" | "topology" | "memory">(
    "trace",
  );
  const [selectedEvent, setSelectedEvent] =
    useState<ExplainabilityEvent | null>(null);
  const [searchSessions, setSearchSessions] = useState("");

  const stopStreamRef = useRef<(() => void) | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesScrollRef = useRef<HTMLDivElement>(null);
  const messagesBottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const initial = loadLocalSessions();
    setSessions(initial);
    if (initial[0]) setActiveId(initial[0].id);

    if (getAccessToken()) {
      listChats()
        .then((remote) => {
          if (!remote.length) return;
          setSessions((prev) => {
            const existingBackendIds = new Set(
              prev.map((s) => s.backendSessionId).filter(Boolean),
            );
            const merged = [...prev];
            for (const r of remote) {
              if (!existingBackendIds.has(r.id)) {
                merged.push({
                  id: r.id,
                  title: r.title || "Saved Incident",
                  createdAt: r.created_at,
                  backendSessionId: r.id,
                  messages: [
                    {
                      role: "assistant",
                      content:
                        "Loaded saved incident session. Send a follow-up query to continue.",
                    },
                  ],
                  explainabilityEvents: [],
                  graphContext: null,
                  primaryService: null,
                  memoryState: null,
                });
              }
            }
            return merged;
          });
        })
        .catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (sessions.length > 0) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions));
      } catch {
        // ignore quota errors
      }
    }
  }, [sessions]);

  const activeSession = useMemo(
    () => sessions.find((s) => s.id === activeId) ?? sessions[0] ?? null,
    [sessions, activeId],
  );

  const updateActiveSession = useCallback(
    (updater: (s: ChatSessionLocal) => ChatSessionLocal) => {
      setSessions((prev) =>
        prev.map((s) => (s.id === activeId ? updater(s) : s)),
      );
    },
    [activeId],
  );

  const scrollToBottom = useCallback(() => {
    messagesBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  const scrollToTop = useCallback(() => {
    messagesScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  useEffect(() => {
    if (
      !activeSession?.backendSessionId ||
      !getAccessToken() ||
      activeSession.messages.length > 1
    ) {
      return;
    }
    const sid = activeSession.backendSessionId;
    const localId = activeSession.id;
    getChatMessages(sid)
      .then((rows) => {
        if (!rows.length) return;
        const parsedMessages: Message[] = rows.map((r) => {
          let content = r.content;
          let isIncidentRelevant = true;
          if (r.role === "assistant") {
            try {
              const obj = JSON.parse(r.content);
              if (obj && typeof obj === "object" && "natural_response" in obj) {
                content = String(obj.natural_response ?? "");
                isIncidentRelevant = Boolean(obj.is_incident_relevant ?? true);
              }
            } catch {
              // raw markdown
            }
          }
          return {
            role: r.role === "user" ? "user" : "assistant",
            content,
            isIncidentRelevant,
          };
        });
        setSessions((prev) =>
          prev.map((s) =>
            s.id === localId && s.messages.length <= 1
              ? { ...s, messages: parsedMessages }
              : s,
          ),
        );
      })
      .catch(() => {});
  }, [activeSession?.id, activeSession?.backendSessionId, activeSession?.messages.length]);

  useEffect(() => {
    scrollToBottom();
  }, [activeSession?.messages.length, scrollToBottom]);

  function handleNewSession() {
    const created = createWelcomeSession();
    setSessions((prev) => [created, ...prev]);
    setActiveId(created.id);
    setAgentStates({});
    setErrorBanner(null);
  }

  async function handleDeleteSession(id: string) {
    const target = sessions.find((s) => s.id === id);
    if (target?.backendSessionId && getAccessToken()) {
      deleteChat(target.backendSessionId).catch(() => {});
    }
    setSessions((prev) => {
      const remaining = prev.filter((s) => s.id !== id);
      if (remaining.length === 0) {
        const fresh = createWelcomeSession();
        setActiveId(fresh.id);
        return [fresh];
      }
      if (id === activeId) setActiveId(remaining[0].id);
      return remaining;
    });
  }

  function handleToggleAgent(key: string) {
    if (REQUIRED_AGENT_KEYS.has(key) || DOCUMENT_ONLY_AGENT_KEYS.has(key)) {
      return;
    }
    setEnabledAgents((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  }

  async function handleFileSelect(e: ChangeEvent<HTMLInputElement>) {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    setUploading(true);
    setErrorBanner(null);
    try {
      const res = await uploadDocuments(files);
      setAttachments((prev) => [
        ...prev,
        ...res.documents.map((d) => ({
          filename: d.filename,
          markdown: d.markdown,
          characters: d.characters,
        })),
      ]);
    } catch (err) {
      setErrorBanner(
        err instanceof Error
          ? err.message
          : "Document upload failed. Check backend connectivity.",
      );
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  function handleStopStream() {
    stopStreamRef.current?.();
    stopStreamRef.current = null;
    setStreaming(false);
  }

  function recordStreamEvent(ev: StreamEvent) {
    const raw =
      typeof ev.data === "object" && ev.data !== null
        ? (ev.data as Record<string, unknown>)
        : null;

    if (ev.event === "session" && raw?.session_id) {
      updateActiveSession((s) => ({
        ...s,
        backendSessionId: String(raw.session_id),
      }));
      return;
    }

    if (ev.agent) {
      const nextStatus: AgentRunState =
        ev.status === "complete"
          ? "complete"
          : ev.status === "skipped"
            ? "skipped"
            : ev.status === "error"
              ? "error"
              : "running";
      setAgentStates((prev) => ({ ...prev, [ev.agent!]: nextStatus }));
    }

    if (ev.event === "graph" && raw) {
      updateActiveSession((s) => ({
        ...s,
        graphContext: raw as GraphContextPayload,
      }));
    }

    if (ev.event === "memory" && raw) {
      updateActiveSession((s) => {
        const prev = s.memoryState ?? {
          bankId: String(raw.bank_id ?? "sentinel-mesh-sre"),
          recalled: [],
          reflection: "",
          retained: false,
        };
        return {
          ...s,
          memoryState: {
            bankId: String(raw.bank_id ?? prev.bankId),
            recalled: Array.isArray(raw.recalled)
              ? (raw.recalled as SessionMemoryState["recalled"])
              : prev.recalled,
            reflection:
              typeof raw.reflection === "string"
                ? raw.reflection
                : prev.reflection,
            retained:
              typeof raw.retained === "boolean" ? raw.retained : prev.retained,
          },
        };
      });
    }

    if (ev.event === "result" && raw) {
      const natural = String(raw.natural_response ?? "Analysis complete.");
      const citations = Array.isArray(raw.web_citations)
        ? (raw.web_citations as WebCitation[])
        : [];
      const blast =
        (raw.blast_radius as Record<string, unknown> | undefined) ?? {};
      const structured: StructuredIncidentSummary = {
        service: raw.service ? String(raw.service) : undefined,
        severity: raw.severity ? String(raw.severity) : undefined,
        rootCause: raw.root_cause ? String(raw.root_cause) : undefined,
        remediationSteps: Array.isArray(raw.remediation_steps)
          ? raw.remediation_steps.map(String)
          : [],
        rollbackSteps: Array.isArray(raw.rollback_steps)
          ? raw.rollback_steps.map(String)
          : [],
        escalationPaths: Array.isArray(raw.escalation_paths)
          ? (raw.escalation_paths as StructuredIncidentSummary["escalationPaths"])
          : [],
        runbookReferences: Array.isArray(raw.runbook_references)
          ? raw.runbook_references.map(String)
          : [],
        timeline: Array.isArray(raw.timeline) ? raw.timeline.map(String) : [],
        blastRadiusCount:
          typeof blast.count === "number" ? blast.count : undefined,
      };

      updateActiveSession((s) => ({
        ...s,
        primaryService: structured.service ?? s.primaryService,
        graphContext:
          (raw.graph_context as GraphContextPayload | undefined) ??
          s.graphContext,
        messages: [
          ...s.messages,
          {
            role: "assistant",
            content: natural,
            isIncidentRelevant: Boolean(raw.is_incident_relevant ?? true),
            citations,
            structured:
              raw.is_incident_relevant === false ? undefined : structured,
          },
        ],
      }));
      setAgentStates((prev) => ({ ...prev, orchestrator: "complete" }));
    }

    const detail = String(
      raw?.description ?? raw?.message ?? ev.step ?? ev.event,
    );
    const exEvent: ExplainabilityEvent = {
      id: crypto.randomUUID(),
      agent: ev.agent ?? "orchestrator",
      step: ev.step ?? ev.event,
      status: ev.status ?? "running",
      detail,
      rawData: raw,
      inputHint: raw?.input ? String(raw.input) : null,
      outputHint: raw?.output ? String(raw.output) : null,
      errorInfo: raw?.error ? String(raw.error) : null,
    };

    updateActiveSession((s) => ({
      ...s,
      explainabilityEvents: [...s.explainabilityEvents, exEvent],
    }));
  }

  function submitQuery(queryText: string) {
    const trimmed = queryText.trim();
    if (!trimmed || streaming || !activeSession) return;

    setErrorBanner(null);
    setAgentStates({});
    const combinedDocs = attachments
      .map((a) => `## ${a.filename}\n\n${a.markdown}`)
      .join("\n\n---\n\n");
    const filenames = attachments.map((a) => a.filename);

    updateActiveSession((s) => ({
      ...s,
      title: s.messages.length <= 1 ? trimmed.slice(0, 60) : s.title,
      messages: [
        ...s.messages,
        { role: "user", content: trimmed, attachments: filenames },
      ],
    }));

    setInput("");
    setAttachments([]);
    setStreaming(true);

    const activeList =
      filenames.length > 0
        ? Array.from(new Set([...enabledAgents, "document_processor"]))
        : enabledAgents;

    stopStreamRef.current = streamIncident(
      trimmed,
      activeSession.backendSessionId,
      combinedDocs,
      activeList,
      recordStreamEvent,
      (sid) => {
        if (sid) {
          updateActiveSession((s) => ({ ...s, backendSessionId: sid }));
        }
        setStreaming(false);
        stopStreamRef.current = null;
      },
      (err) => {
        setErrorBanner(err.message);
        setStreaming(false);
        stopStreamRef.current = null;
      },
      filenames,
    );
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    submitQuery(input);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submitQuery(input);
    }
  }

  const filteredSessions = sessions.filter((s) =>
    s.title.toLowerCase().includes(searchSessions.toLowerCase()),
  );

  return (
    <div className="h-screen flex flex-col bg-void text-chrome overflow-hidden">
      {/* Top Command Bar */}
      <header className="h-14 shrink-0 border-b border-border-1 bg-void/85 backdrop-blur-xl px-4 pr-44 flex items-center justify-between z-40">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/"
            className="p-2 rounded-lg border border-border-1 text-chrome-dim hover:text-holo hover:border-holo transition-colors"
            title="Back to overview"
          >
            <ArrowLeft size={14} />
          </Link>
          <div className="flex items-center gap-2 min-w-0">
            <Cpu size={16} className="text-holo shrink-0" />
            <span className="font-display font-bold text-sm truncate">
              Sentinel<span className="text-holo">Mesh</span> Console
            </span>
            {streaming && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-holo/15 border border-holo/40 text-[10px] font-mono text-holo">
                <span className="w-1.5 h-1.5 rounded-full bg-holo animate-ping" />
                STREAMING SSE
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs font-sans font-medium">
          <Link
            href="/settings"
            className="px-3 py-1.5 rounded-lg border border-border-1 text-chrome-dim hover:text-holo hover:border-holo transition-colors"
          >
            Settings
          </Link>
          <Link
            href="/help"
            className="px-3 py-1.5 rounded-lg border border-border-1 text-chrome-dim hover:text-holo hover:border-holo transition-colors hidden sm:inline-block"
          >
            Help
          </Link>
        </div>
      </header>

      {/* Main 3-Pane Command Workspace */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* LEFT PANE: AGENT CONSTELLATION & SESSIONS */}
        <aside className="w-72 shrink-0 border-r border-border-1 glass-panel hidden lg:flex flex-col min-h-0">
          <div className="p-3 border-b border-border-1 flex items-center gap-1.5">
            {(
              [
                ["agents", "Agents (13)"],
                ["sessions", "History"],
              ] as const
            ).map(([tab, label]) => (
              <button
                key={tab}
                onClick={() => setLeftTab(tab)}
                className={`flex-1 relative py-1.5 rounded-lg text-xs font-sans font-medium transition-colors ${
                  leftTab === tab
                    ? "text-void font-bold"
                    : "text-chrome-dim hover:text-chrome"
                }`}
              >
                {leftTab === tab && (
                  <motion.span
                    layoutId="left-tab-pill"
                    className="absolute inset-0 rounded-lg bg-gradient-to-r from-holo to-plasma"
                  />
                )}
                <span className="relative z-10">{label}</span>
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-3">
            {leftTab === "agents" ? (
              <AgentConstellation
                enabledAgents={enabledAgents}
                onToggleAgent={handleToggleAgent}
                agentStates={agentStates}
                hasAttachments={attachments.length > 0}
              />
            ) : (
              <div className="space-y-3">
                <button
                  onClick={handleNewSession}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-holo/15 border border-holo/40 text-xs font-sans font-semibold text-holo hover:bg-holo hover:text-void transition-all"
                >
                  <Plus size={14} />
                  New Incident Session
                </button>

                <input
                  value={searchSessions}
                  onChange={(e) => setSearchSessions(e.target.value)}
                  placeholder="Search sessions..."
                  className="w-full px-3 py-2 rounded-lg bg-surface-2 border border-border-1 text-xs font-sans text-chrome placeholder:text-chrome-dim/60 focus:outline-none focus:border-holo"
                />

                <div className="space-y-1.5">
                  {filteredSessions.map((s) => (
                    <div
                      key={s.id}
                      onClick={() => setActiveId(s.id)}
                      className={`group flex items-center justify-between gap-2 p-2.5 rounded-xl border cursor-pointer transition-all ${
                        s.id === activeSession?.id
                          ? "border-holo/50 bg-holo/10"
                          : "border-border-1 bg-surface-2/50 hover:border-border-2"
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <History size={12} className="text-holo shrink-0" />
                        <span className="text-[13px] font-chat font-medium truncate">
                          {s.title}
                        </span>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteSession(s.id);
                        }}
                        className="opacity-0 group-hover:opacity-100 text-chrome-dim hover:text-ember transition-opacity"
                        aria-label="Delete session"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* CENTER PANE: STREAMING INCIDENT CONSOLE */}
        <main className="flex-1 flex flex-col min-w-0 min-h-0 relative">
          <div
            ref={messagesScrollRef}
            className="flex-1 overflow-y-auto px-4 sm:px-8 py-6 space-y-5"
          >
            {errorBanner && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="max-w-4xl mx-auto p-3.5 rounded-xl bg-ember/15 border border-ember/50 text-sm font-sans text-ember flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2">
                  <AlertTriangle size={15} className="shrink-0" />
                  <span>{errorBanner}</span>
                </div>
                <button onClick={() => setErrorBanner(null)}>
                  <X size={14} />
                </button>
              </motion.div>
            )}

            <div className="max-w-4xl mx-auto space-y-5">
              {activeSession?.messages.map((msg, idx) => (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25 }}
                  className={`flex ${
                    msg.role === "user" ? "justify-end" : "justify-start"
                  }`}
                >
                  <div
                    className={`max-w-[92%] rounded-2xl p-4 sm:p-5 ${
                      msg.role === "user"
                        ? "bg-gradient-to-br from-holo/20 to-quantum/20 border border-holo/40"
                        : "glass-panel border border-border-1 w-full"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <span className="text-[11px] font-display font-bold uppercase tracking-wider text-holo flex items-center gap-1.5">
                        {msg.role === "user" ? (
                          "OPERATOR QUERY"
                        ) : (
                          <>
                            <Sparkles size={12} />
                            SENTINELMESH INTELLIGENCE
                          </>
                        )}
                      </span>
                      {msg.structured?.severity && (
                        <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-ember/15 border border-ember/40 text-ember">
                          {msg.structured.severity} •{" "}
                          {msg.structured.service ?? "unknown"}
                        </span>
                      )}
                    </div>

                    {msg.attachments && msg.attachments.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mb-2.5">
                        {msg.attachments.map((file) => (
                          <span
                            key={file}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-surface-2 border border-border-1 text-[11px] font-mono text-plasma"
                          >
                            <FileText size={10} />
                            {file}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="chat-prose font-chat max-w-none text-[15px] leading-relaxed text-chrome">
                      <ReactMarkdown>{msg.content}</ReactMarkdown>
                    </div>

                    {msg.structured && (
                      <div className="mt-4 pt-4 border-t border-border-1 grid grid-cols-1 md:grid-cols-2 gap-3 text-sm font-chat">
                        {msg.structured.rootCause && (
                          <div className="p-3.5 rounded-xl bg-surface-2/80 border border-border-1 md:col-span-2">
                            <div className="text-[11px] font-display font-bold text-holo uppercase tracking-wider mb-1">
                              Root Cause Summary
                            </div>
                            <p className="font-chat text-[14px] leading-relaxed text-chrome">
                              {msg.structured.rootCause}
                            </p>
                          </div>
                        )}

                        {msg.structured.remediationSteps &&
                          msg.structured.remediationSteps.length > 0 && (
                            <div className="p-3.5 rounded-xl bg-surface-2/80 border border-plasma/25">
                              <div className="text-[11px] font-display font-bold text-plasma uppercase tracking-wider mb-1.5 flex items-center gap-1">
                                <Shield size={11} />
                                Immediate Remediation
                              </div>
                              <ul className="space-y-1.5 text-[13px] font-chat text-chrome-dim">
                                {msg.structured.remediationSteps.map(
                                  (step, sIdx) => (
                                    <li
                                      key={sIdx}
                                      className="flex items-start gap-1.5 leading-relaxed"
                                    >
                                      <CheckCircle2
                                        size={13}
                                        className="text-plasma mt-1 shrink-0"
                                      />
                                      <span>{step}</span>
                                    </li>
                                  ),
                                )}
                              </ul>
                            </div>
                          )}

                        {msg.structured.rollbackSteps &&
                          msg.structured.rollbackSteps.length > 0 && (
                            <div className="p-3.5 rounded-xl bg-surface-2/80 border border-amber/25">
                              <div className="text-[11px] font-display font-bold text-amber uppercase tracking-wider mb-1.5">
                                Rollback Plan
                              </div>
                              <ul className="space-y-1.5 text-[13px] font-chat text-chrome-dim leading-relaxed">
                                {msg.structured.rollbackSteps.map(
                                  (step, rIdx) => (
                                    <li key={rIdx}>• {step}</li>
                                  ),
                                )}
                              </ul>
                            </div>
                          )}
                      </div>
                    )}

                    {msg.citations && msg.citations.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-border-1 flex flex-wrap gap-2">
                        {msg.citations.slice(0, 5).map((c, cIdx) => (
                          <a
                            key={cIdx}
                            href={c.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-2 border border-border-1 text-[11px] font-sans text-holo hover:border-holo transition-colors"
                          >
                            <ExternalLink size={10} />
                            <span className="truncate max-w-[180px]">
                              {c.title}
                            </span>
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                </motion.div>
              ))}

              {streaming && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="glass-panel rounded-2xl p-4 border border-holo/40 flex items-center gap-3 text-sm font-chat text-holo"
                >
                  <div className="flex items-end gap-1 h-4">
                    <span className="w-1 h-full bg-holo eq-bar-1 rounded" />
                    <span className="w-1 h-full bg-plasma eq-bar-2 rounded" />
                    <span className="w-1 h-full bg-quantum eq-bar-3 rounded" />
                    <span className="w-1 h-full bg-holo eq-bar-4 rounded" />
                  </div>
                  <span>
                    Orchestrator is coordinating specialist agents via SSE...
                  </span>
                </motion.div>
              )}

              {/* Starter Prompts */}
              {activeSession && activeSession.messages.length <= 1 && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2">
                  {starterPrompts.map((prompt) => (
                    <motion.button
                      key={prompt}
                      whileHover={{ y: -3, scale: 1.01 }}
                      whileTap={{ scale: 0.99 }}
                      onClick={() => submitQuery(prompt)}
                      className="text-left p-3.5 rounded-xl glass-panel border border-border-1 hover:border-holo/50 text-[13px] font-chat leading-snug text-chrome-dim hover:text-chrome transition-all"
                    >
                      {prompt}
                    </motion.button>
                  ))}
                </div>
              )}

              <div ref={messagesBottomRef} />
            </div>
          </div>

          {/* Floating Scroll Controls */}
          <div className="absolute right-4 bottom-32 flex flex-col gap-1.5 z-20">
            <button
              onClick={scrollToTop}
              className="p-2 rounded-lg glass-panel border border-border-1 text-chrome-dim hover:text-holo hover:border-holo transition-colors"
              title="Scroll to top"
            >
              <ArrowUp size={13} />
            </button>
            <button
              onClick={scrollToBottom}
              className="p-2 rounded-lg glass-panel border border-border-1 text-chrome-dim hover:text-holo hover:border-holo transition-colors"
              title="Scroll to bottom"
            >
              <ArrowDown size={13} />
            </button>
          </div>

          {/* Composer */}
          <form
            onSubmit={handleSubmit}
            className="border-t border-border-1 glass-panel p-3 sm:p-4"
          >
            <div className="max-w-4xl mx-auto space-y-2.5">
              <AnimatePresence>
                {attachments.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="flex flex-wrap gap-2"
                  >
                    {attachments.map((att) => (
                      <span
                        key={att.filename}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-plasma/10 border border-plasma/35 text-[11px] font-mono text-plasma"
                      >
                        <FileText size={11} />
                        {att.filename} ({att.characters} chars)
                        <button
                          type="button"
                          onClick={() =>
                            setAttachments((prev) =>
                              prev.filter((a) => a.filename !== att.filename),
                            )
                          }
                          className="hover:text-ember"
                        >
                          <X size={11} />
                        </button>
                      </span>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="flex items-end gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.html,.htm,.md,.markdown,.csv,.txt,.log,.json,.yaml,.yml"
                  onChange={handleFileSelect}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploading || streaming}
                  onClick={() => fileInputRef.current?.click()}
                  className="p-3 rounded-xl border border-border-1 bg-surface-2 text-chrome-dim hover:text-holo hover:border-holo transition-colors disabled:opacity-40"
                  title="Attach evidence documents"
                >
                  <Paperclip
                    size={16}
                    className={uploading ? "animate-spin text-holo" : ""}
                  />
                </button>

                <textarea
                  rows={2}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Describe the incident, paste stack traces, or ask SentinelMesh..."
                  className="flex-1 resize-none rounded-xl bg-surface-2 border border-border-1 px-4 py-2.5 text-sm sm:text-[15px] font-chat text-chrome placeholder:text-chrome-dim/60 focus:outline-none focus:border-holo"
                />

                {streaming ? (
                  <button
                    type="button"
                    onClick={handleStopStream}
                    className="px-4 py-3 rounded-xl bg-ember text-white font-display font-bold text-xs flex items-center gap-1.5 shadow-[0_0_20px_rgba(255,59,92,0.35)] hover:opacity-90 transition-opacity"
                  >
                    <Square size={13} />
                    Stop
                  </button>
                ) : (
                    <button
                      type="submit"
                      disabled={!input.trim()}
                      className="holo-shimmer futuristic-glow-hover px-4 py-3 rounded-xl bg-gradient-to-r from-holo to-plasma text-void font-display font-bold text-xs flex items-center gap-1.5 shadow-[0_0_20px_color-mix(in_srgb,var(--holo)_35%,transparent)] hover:scale-[1.02] transition-all disabled:opacity-40"
                    >
                    <Send size={14} />
                    Analyze
                  </button>
                )}
              </div>
            </div>
          </form>
        </main>

        {/* RIGHT PANE: EXPLAINABILITY TRACE + REACTFLOW TOPOLOGY */}
        <aside className="w-80 xl:w-96 shrink-0 border-l border-border-1 glass-panel hidden md:flex flex-col min-h-0">
          <div className="p-3 border-b border-border-1 flex items-center gap-1">
            {(
              [
                ["trace", "Trace", Sparkles],
                ["topology", "Graph", Network],
                ["memory", "Hindsight", BrainCircuit],
              ] as const
            ).map(([tab, label, Icon]) => (
              <button
                key={tab}
                onClick={() => setRightTab(tab)}
                className={`flex-1 relative py-1.5 rounded-lg text-xs font-sans font-medium transition-colors flex items-center justify-center gap-1.5 ${
                  rightTab === tab
                    ? "text-void font-bold"
                    : "text-chrome-dim hover:text-chrome"
                }`}
              >
                {rightTab === tab && (
                  <motion.span
                    layoutId="right-tab-pill"
                    className="absolute inset-0 rounded-lg bg-gradient-to-r from-holo to-plasma"
                  />
                )}
                <Icon size={12} className="relative z-10" />
                <span className="relative z-10">{label}</span>
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
            {rightTab === "trace" ? (
              activeSession && activeSession.explainabilityEvents.length > 0 ? (
                activeSession.explainabilityEvents.map((ev) => (
                  <ExplainabilityCard
                    key={ev.id}
                    event={ev}
                    onOpen={setSelectedEvent}
                  />
                ))
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-center p-6 border border-dashed border-border-1 rounded-xl">
                  <Sparkles size={26} className="text-holo/60 mb-3" />
                  <p className="text-xs sm:text-[13px] font-sans leading-relaxed text-chrome-dim">
                    Real-time SSE explainability cards appear here as each of
                    the 12 agents executes.
                  </p>
                </div>
              )
            ) : rightTab === "topology" ? (
              <TopologyGraph
                primaryService={activeSession?.primaryService}
                graphContext={activeSession?.graphContext}
              />
            ) : (
              <HindsightMemoryPanel
                sessionMemory={activeSession?.memoryState}
              />
            )}
          </div>
        </aside>
      </div>

      <ExplainabilityModal
        event={selectedEvent}
        onClose={() => setSelectedEvent(null)}
      />
    </div>
  );
}
