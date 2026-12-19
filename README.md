# SentinelMesh — Autonomous Multi-Agent Cloud & SRE Incident Command Platform

SentinelMesh is an autonomous multi-agent SRE incident command platform built from scratch using a central **IncidentOrchestrator** coordinating **12 specialist AI agents** + **Hindsight AI Agent Memory** (`retain`, `recall`, `reflect` via [hindsight.vectorize.io](https://hindsight.vectorize.io/)) over real-time Server-Sent Events (SSE), backed by a **Neo4j** 3-hop service dependency graph, **PostgreSQL**, **Redis + Celery**, **MCP integrations** (GitHub, Terraform, Ops Inspector), and a futuristic **Next.js 15 + Framer Motion + anime.js + ReactFlow** command console.

---

## Run the Entire Application (Frontend + Backend)

### Option A — Full Stack in Docker (Recommended, Starts All Services in ~2s)

Starts **Frontend (`:3000`) + Backend (`:8000`) + Postgres + Neo4j + Redis + Celery Worker/Beat + Hindsight Cloud**:

```bash
# Run in background (returns to prompt; open http://localhost:3000 or stream logs below)
docker compose up -d

# Or run in foreground to see live backend/frontend startup logs directly in terminal:
docker compose up
```

> **Note:** `-d` runs containers in the background without printing `Uvicorn` / `Next.js` logs to your terminal. Wait ~10–15s for healthchecks, open http://localhost:3000, or run `docker compose logs -f backend frontend` to watch live logs.

- **First-time build (or after changing dependencies):** `docker compose up -d --build`
- **Include self-hosted Hindsight Docker container:** `docker compose --profile local-hindsight up -d`
- **Production stack (Supabase + Nginx reverse proxy on `:80`, no domain needed):**
  ```bash
  docker compose --env-file .env.production -f docker-compose.prod.yml up -d --build
  ```
- **Check status / follow logs / stop everything:** `docker compose ps` · `docker compose logs -f backend frontend` · `docker compose down`

- **Frontend Console:** http://localhost:3000
- **Backend API & Docs:** http://localhost:8000/docs
- **Neo4j Browser:** http://localhost:7474
- **Hindsight Web UI (when using `--profile local-hindsight`):** http://localhost:9999 (API: http://localhost:8888)

---

### Option B — Fast Local Dev Without Docker (Frontend + Backend Only)

> **Stop Docker first if Option A was running:** `docker compose down` (otherwise ports `3000`/`8000` remain bound by Docker and Next.js falls back to `:3001`).

**Windows (PowerShell):**
```powershell
.\start.ps1
```

**macOS / Linux:**
```bash
chmod +x start.sh && ./start.sh
```

- Uses **Next.js Turbopack** (`next dev --turbopack`) and **targeted Uvicorn reload** (`--reload-dir app`) with lazy-loaded AI/MCP agents so the server binds port `8000` in ~3 seconds.
- Automatically initializes `backend/.env` and `frontend/.env.local` on first run; pass `-Migrate` (`./start.sh --migrate`) if you need to re-run local SQLite table creation.
- **Frontend Console:** http://localhost:3000
- **Backend API & Docs:** http://localhost:8000/docs

---

## Hindsight Persistent Memory (Cloud or Open Source)

- **Hindsight Cloud:** Point `HINDSIGHT_BASE_URL=https://api.hindsight.ai` and set `HINDSIGHT_API_KEY=hsk_...` in `backend/.env` or in `/settings`.
- **Open-Source Self-Hosted (Docker):** Included in `docker-compose.yml` under profile `local-hindsight` (`ghcr.io/vectorize-io/hindsight:latest` on ports `8888` API / `9999` Web UI), with `HINDSIGHT_BASE_URL=http://localhost:8888`.
- **Pipeline Integration:** Before RCA, `IncidentOrchestrator` executes `Hindsight.recall()` and `Hindsight.reflect()` to surface prior root causes and remediations; after remediation, `Hindsight.retain()` persists the structured incident outcome back into the memory bank.

---

## Architecture & 12 Specialist Agents

1. **Orchestrator** (`app/agents/orchestrator`): Routes turns across all 12 specialists, manages `IncidentState`, enforces guardrails, and emits real-time SSE telemetry.
2. **Document Processor** (`app/agents/document_processor`): Converts uploaded PDF, DOCX, PPTX, XLSX, HTML, CSV, Markdown, and log files via `POST /api/v1/documents/convert`.
3. **Classifier** (`app/agents/classifier`): Extracts service, severity (`P0`–`P3`), incident type, affected components, and confidence.
4. **Entity Extractor** (`app/agents/entity_extractor`): Extracts services, deployments, metrics, error codes, and Cypher search hints.
5. **Repo Scanner** (`app/agents/repo_scouter`): Inspects GitHub commits, open PRs, and CI checks via GitHub MCP.
6. **Terraform Scanner** (`app/agents/terraform_scouter`): Inspects Terraform workspaces, plan diffs, and IaC drift via Terraform MCP.
7. **Graph Analyzer** (`app/agents/graph_analyzer`): Runs 9 Neo4j Cypher queries to compute 3-hop blast radius, upstream callers, runbooks, and team ownership.
8. **Web Intelligence** (`app/agents/web_searcher`): Searches DuckDuckGo for known CVEs, vendor outages, and post-mortems.
9. **Ops Analyst** (`app/agents/ops_analyst`): Queries the custom Ops Inspector MCP server (`parse_stack_trace`, `calculate_error_rate`, `format_incident_brief`, `check_service_health`).
10. **Crew Intelligence** (`app/agents/crew`): Runs a sequential CrewAI intelligence crew (Gatherer → Synthesiser).
11. **Root Cause Finder** (`app/agents/root_cause_finder`): Produces primary root cause, confidence-weighted causal chain, deployment correlation, and timeline reconstruction.
12. **Remediator** (`app/agents/remediator`): Generates immediate `kubectl`/CLI actions, rollback steps, escalation Slack paths, and runbook links.
13. **Conversationalist** (`app/agents/conversationalist`): Produces the operator-ready Markdown narrative, citations, and compacted conversation summary.

---

## Verification

```bash
# Backend tests
cd backend && python -m pytest tests/ -v

# Frontend checks
cd frontend && npm run type-check && npm run lint && npm run build
```

---

## Production Deployment (Supabase + Hindsight + Docker / Cloud)

See [DEPLOY.md](DEPLOY.md) for domain-free production deployment instructions using `docker-compose.prod.yml` + Nginx, Supabase PostgreSQL (`supabase/migrations/20261218000000_sentinelmesh_schema.sql`), Hindsight (Cloud or Docker), Render (`render.yaml`), Fly.io (`backend/fly.toml`), and Vercel (`frontend/vercel.json`).
