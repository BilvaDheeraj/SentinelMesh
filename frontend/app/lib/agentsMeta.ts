import {
  Activity,
  Brain,
  FileSearch,
  FileText,
  GitBranch,
  Network,
  Radar,
  ScanSearch,
  Shield,
  Sparkles,
  Workflow,
  Wrench,
  type LucideIcon,
} from "lucide-react";

export type AgentCategory = "orchestration" | "intake" | "intelligence" | "reasoning";

export interface AgentMeta {
  key: string;
  name: string;
  icon: LucideIcon;
  color: string;
  statusHint: string;
  role: string;
  category: AgentCategory;
  required: boolean;
  docOnly?: boolean;
  defaultDisabled?: boolean;
  badge: string;
}

export const AGENT_CATALOG: AgentMeta[] = [
  {
    key: "orchestrator",
    name: "Orchestrator",
    icon: Workflow,
    color: "var(--holo)",
    statusHint: "Routes pipeline",
    role: "Coordinates all 12 specialist agents, carries forward IncidentState, enforces guardrails, and streams real-time SSE telemetry.",
    category: "orchestration",
    required: true,
    badge: "CORE",
  },
  {
    key: "document_processor",
    name: "Document Processor",
    icon: FileText,
    color: "var(--plasma)",
    statusHint: "Parses evidence",
    role: "Converts PDF, DOCX, PPTX, XLS/XLSX, HTML, Markdown, CSV, and log attachments into structured context via MarkItDown.",
    category: "intake",
    required: false,
    docOnly: true,
    badge: "INTAKE",
  },
  {
    key: "classifier",
    name: "Classifier",
    icon: Radar,
    color: "var(--plasma)",
    statusHint: "Scores severity",
    role: "Extracts primary service, severity (P0–P3), incident type, affected components, and confidence using structured LLM output.",
    category: "intake",
    required: true,
    badge: "TRIAGE",
  },
  {
    key: "entity_extractor",
    name: "Entity Extractor",
    icon: ScanSearch,
    color: "var(--holo)",
    statusHint: "Extracts entities",
    role: "Parses services, deployments, metric names, error codes, time windows, and generates Cypher-ready Neo4j search hints.",
    category: "intake",
    required: true,
    badge: "NER",
  },
  {
    key: "repo_scout",
    name: "Repo Scanner",
    icon: GitBranch,
    color: "var(--plasma)",
    statusHint: "Scans GitHub MCP",
    role: "Connects to GitHub MCP to inspect recent commits, open pull requests, and failing CI check runs.",
    category: "intelligence",
    required: false,
    defaultDisabled: true,
    badge: "MCP",
  },
  {
    key: "terraform_scout",
    name: "Terraform Scanner",
    icon: Wrench,
    color: "var(--quantum)",
    statusHint: "Checks IaC drift",
    role: "Queries Terraform MCP workspaces for state drift, recent plan/apply runs, and infrastructure changes.",
    category: "intelligence",
    required: false,
    defaultDisabled: true,
    badge: "IaC MCP",
  },
  {
    key: "graph_analyzer",
    name: "Graph Analyzer",
    icon: Network,
    color: "var(--amber)",
    statusHint: "Maps blast radius",
    role: "Runs 9 Neo4j Cypher queries to map 3-hop blast radius, upstream callers, deployments, runbooks, and team ownership.",
    category: "intelligence",
    required: true,
    badge: "NEO4J",
  },
  {
    key: "web_searcher",
    name: "Web Intelligence",
    icon: FileSearch,
    color: "var(--ember)",
    statusHint: "Searches CVEs",
    role: "Queries DuckDuckGo Instant Answer & web signals for vendor outages, CVEs, advisories, and post-mortems.",
    category: "intelligence",
    required: false,
    badge: "OSINT",
  },
  {
    key: "ops_analyst",
    name: "Ops Analyst",
    icon: Activity,
    color: "var(--amber)",
    statusHint: "Reads telemetry",
    role: "Uses the Ops Inspector MCP server to parse stack traces, compute error rates, and inspect service health.",
    category: "intelligence",
    required: false,
    badge: "OPS MCP",
  },
  {
    key: "crew",
    name: "Crew Intelligence",
    icon: Sparkles,
    color: "var(--holo)",
    statusHint: "Synthesizes brief",
    role: "Runs a sequential CrewAI intelligence crew (Gatherer → Synthesiser) to correlate external signals.",
    category: "intelligence",
    required: false,
    badge: "CREWAI",
  },
  {
    key: "root_cause_finder",
    name: "Root Cause Finder",
    icon: Brain,
    color: "var(--quantum)",
    statusHint: "Builds causal chain",
    role: "Synthesizes graph, telemetry, code, IaC, and web evidence into a confidence-scored causal chain and timeline.",
    category: "reasoning",
    required: true,
    badge: "RCA",
  },
  {
    key: "remediator",
    name: "Remediator",
    icon: Shield,
    color: "var(--plasma)",
    statusHint: "Plans rollback",
    role: "Generates immediate kubectl/CLI actions, rollback steps, Slack escalation paths, and runbook links.",
    category: "reasoning",
    required: true,
    badge: "ACTION",
  },
  {
    key: "conversationalist",
    name: "Conversationalist",
    icon: Sparkles,
    color: "var(--quantum)",
    statusHint: "Narrates report",
    role: "Produces the operator-ready Markdown narrative, citations, and compacted history summary (plus off-topic chat replies).",
    category: "reasoning",
    required: true,
    badge: "NARRATIVE",
  },
];

export const REQUIRED_AGENT_KEYS = new Set(
  AGENT_CATALOG.filter((a) => a.required).map((a) => a.key),
);

export const DOCUMENT_ONLY_AGENT_KEYS = new Set(
  AGENT_CATALOG.filter((a) => a.docOnly).map((a) => a.key),
);

export const DEFAULT_ENABLED_AGENT_KEYS = AGENT_CATALOG.filter(
  (a) => !a.docOnly && (a.required || !a.defaultDisabled),
).map((a) => a.key);
