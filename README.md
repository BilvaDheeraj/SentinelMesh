<div align="center">

# SentinelMesh

**Autonomous Multi-Agent Cloud & SRE Incident Command Platform**

[![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688?style=flat-square&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Next.js](https://img.shields.io/badge/Next.js-15-000000?style=flat-square&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![Python](https://img.shields.io/badge/Python-3.12+-3776AB?style=flat-square&logo=python&logoColor=white)](https://www.python.org/)
[![Neo4j](https://img.shields.io/badge/Neo4j-5.18-008CC1?style=flat-square&logo=neo4j&logoColor=white)](https://neo4j.com/)
[![PostgreSQL](https://img.shields.io/badge/Supabase%20%2F%20PostgreSQL-16-4169E1?style=flat-square&logo=postgresql&logoColor=white)](https://supabase.com/)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=flat-square&logo=docker&logoColor=white)](https://www.docker.com/)

SentinelMesh coordinates **12 specialist AI agents** under a central **IncidentOrchestrator** over real-time **Server-Sent Events (SSE)** to triage production incidents, traverse a **3-hop Neo4j service dependency graph**, correlate **GitHub & Terraform MCP** changes, recall historical outages from **Hindsight Agent Memory**, identify root causes, and stream actionable remediation plans.

</div>

---

## Highlights

- **Parallel Multi-Agent SSE Pipeline (~11s Warm End-to-End):** Classifies severity & service first, then fans out entity extraction, 3-hop Neo4j traversal, Hindsight memory recall/reflect, DuckDuckGo web OSINT, Ops Inspector telemetry, GitHub MCP, Terraform MCP, and enrichment synthesis concurrently via `asyncio` while streaming every step live.
- **Interactive 3-Hop Service Topology:** Executes 9 Neo4j Cypher queries to map upstream callers, downstream databases/caches/queues, recent deployments, team Slack channels, and runbook links — rendered interactively with **ReactFlow**.
- **Persistent Hindsight AI Memory:** Integrates with [Hindsight Cloud](https://hindsight.vectorize.io/) or a self-hosted Hindsight Docker container to run semantic/temporal `recall()` and `reflect()` before RCA, and asynchronous `retain()` after remediation.
- **Live MCP & Multi-Format Evidence:** Connects to **GitHub MCP**, **Terraform MCP**, and a built-in **Ops Inspector MCP** server, plus ingests `PDF`, `DOCX`, `PPTX`, `XLSX`, `HTML`, `MD`, `CSV`, `JSON`, `YAML`, and log files via MarkItDown.
- **Security Guardrails & PII Scrubbing:** Built-in prompt-injection filtering, input bounds, and Presidio (`en_core_web_sm`) / regex PII scrubbing prior to LLM invocation.
- **Runtime Multi-Provider Switching:** Switch **Google Gemini**, **OpenAI**, and **Anthropic** models, MCP tokens, and Hindsight banks live from `/settings` with automatic transient-quota/timeout fallback rotation and encrypted database persistence.
- **Dual-Theme Command Console:** Cyber-HUD UI supporting Dark & Light themes, real-time agent constellation toggles, explainability drawer with raw telemetry JSON, and chat session persistence.

---

## Architecture & Execution Flow

```mermaid
flowchart LR
    U["Operator Query / Attached Logs"] --> G["Security Guardrails & PII Scrubber"]
    G --> C["Classifier Agent (Service + Severity P0-P3)"]
    C -->|Off-Topic| CONV["Conversationalist Reply"]
    C -->|Incident| PAR

    subgraph PAR["Concurrent Intelligence Fan-Out"]
        direction TB
        E["Entity Extractor"] --> N["Graph Analyzer (Neo4j 3-Hop Blast Radius)"]
        H["Hindsight Memory (Recall + Reflect)"]
        W["Web Intelligence (DuckDuckGo OSINT)"]
        O["Ops Analyst (Ops Inspector MCP)"]
        R["Repo Scanner (GitHub MCP)"]
        T["Terraform Scanner (IaC MCP)"]
        CR["Crew Intelligence Synthesis"]
    end

    PAR --> RCA["Root Cause Finder (Causal Chain + Timeline)"]
    RCA --> REM["Remediator (Actions + Rollback + Escalations)"]
    REM --> CONV2["Conversationalist (Markdown Mission Narrative)"]
    CONV2 --> RET["Hindsight Async Retain + SSE Result"]
```

---

## Agent Roster (13 Nodes)

| # | Agent | Module | Role |
| :-: | :--- | :--- | :--- |
| 0 | **Orchestrator** | `app/agents/orchestrator` | Manages `IncidentState`, routes turns, fans out concurrent tasks, and streams SSE events. |
| 1 | **Document Processor** | `app/agents/document_processor` | Converts uploaded PDF, DOCX, PPTX, XLSX, HTML, CSV, Markdown, and logs via `POST /api/v1/documents/convert`. |
| 2 | **Classifier** | `app/agents/classifier` | Extracts target service, severity (`P0`–`P3`), incident type, trigger hints, and confidence score. |
| 3 | **Entity Extractor** | `app/agents/entity_extractor` | Identifies impacted services, deployments, metrics, error codes, and Cypher query hints. |
| 4 | **Repo Scanner** *(optional)* | `app/agents/repo_scouter` | Queries GitHub MCP for recent commits, open pull requests, and failing CI runs. |
| 5 | **Terraform Scanner** *(optional)* | `app/agents/terraform_scouter` | Queries Terraform MCP workspaces for state drift, recent plans, and apply runs. |
| 6 | **Graph Analyzer** | `app/agents/graph_analyzer` | Queries Neo4j for 3-hop blast radius, upstream callers, deployments, incidents, runbooks, and ownership. |
| 7 | **Web Intelligence** *(optional)* | `app/agents/web_searcher` | Performs concurrent DuckDuckGo searches for known bugs, CVEs, vendor status, and post-mortems. |
| 8 | **Ops Analyst** *(optional)* | `app/agents/ops_analyst` | Runs Ops Inspector tools (`parse_stack_trace`, `calculate_error_rate`, `format_incident_brief`, `check_service_health`). |
| 9 | **Crew Intelligence** *(optional)* | `app/agents/crew` | Synthesizes external intelligence signals into deployment risks and known issue briefs. |
| 10 | **Root Cause Finder** | `app/agents/root_cause_finder` | Builds the primary root cause, confidence-weighted causal chain, and reconstructed timeline. |
| 11 | **Remediator** | `app/agents/remediator` | Generates prioritized CLI/`kubectl` actions, rollback plans, team Slack escalations, and runbook links. |
| 12 | **Conversationalist** | `app/agents/conversationalist` | Produces the operator-ready Markdown mission summary, citations, and compacted session memory. |

---

## Quick Start

### Prerequisites

- **Docker & Docker Compose** *(recommended for full-stack run with Postgres, Neo4j, Redis, Celery)*
- **Python 3.12+** & **Node.js 20+** *(only required if running Option B outside Docker)*
- At least one LLM API key (**Google Gemini**, **OpenAI**, or **Anthropic**)

---

### Option A — Full Stack with Docker Compose (Recommended)

Starts **Frontend (`:3000`) + Backend (`:8000`) + PostgreSQL (`:5432`) + Neo4j (`:7474` / `:7687`) + Redis (`:6379`) + Celery Worker/Beat + Auto Neo4j Seeding**:

1. **Configure backend environment:**
   ```bash
   cp backend/.env.example backend/.env
   ```
   Add your LLM key (e.g., `LLM_PROVIDER=google`, `LLM_MODEL=gemini-3.5-flash-lite`, `GOOGLE_API_KEY=...`) and optional `HINDSIGHT_API_KEY` / `GITHUB_TOKEN` in `backend/.env`.

2. **Launch the stack:**
   ```bash
   # Build and start all services in the background (returns to shell prompt):
   docker compose up -d --build

   # Or start in foreground to stream live startup logs in your terminal:
   docker compose up --build
   ```

   > **Note:** `docker compose up -d` runs containers in detached background mode and returns immediately once services start. Allow ~10–15s for healthchecks, open **http://localhost:3000**, or stream logs with `docker compose logs -f backend frontend`.

3. **Optional — Include self-hosted Hindsight Docker container:**
   ```bash
   docker compose --profile local-hindsight up -d
   ```

4. **Service URLs:**
   - **Frontend Command Console:** http://localhost:3000
   - **Backend Swagger API Docs:** http://localhost:8000/docs
   - **Neo4j Browser:** http://localhost:7474
   - **Hindsight Web UI (`--profile local-hindsight`):** http://localhost:9999 *(API: http://localhost:8888)*

5. **Operations:**
   ```bash
   docker compose ps                        # Check service health
   docker compose logs -f backend frontend  # Follow application logs
   docker compose down                      # Stop all containers
   ```

---

### Option B — Fast Local Dev Without Docker (Frontend + Backend Only)

> If Docker Compose is already running, stop it first (`docker compose down`) so ports `3000` and `8000` are free.

**Windows (PowerShell):**
```powershell
.\start.ps1
```

**macOS / Linux:**
```bash
chmod +x start.sh && ./start.sh
```

- Automatically initializes `backend/.env` and `frontend/.env.local` on first run; pass `-Migrate` (`./start.sh --migrate`) to re-run table migrations.
- Runs **Next.js Turbopack** (`next dev --turbopack`) on **http://localhost:3000** and **FastAPI Uvicorn** (`--reload-dir app`) on **http://localhost:8000/docs**.

---

## Configuration Reference

All backend settings can be defined in `backend/.env` (local/Docker) or `.env.production` (production) and adjusted live at runtime from **`/settings`**:

| Variable | Description | Example / Default |
| :--- | :--- | :--- |
| `LLM_PROVIDER` | Active LLM provider (`google`, `openai`, `anthropic`) | `google` |
| `LLM_MODEL` | Primary model identifier | `gemini-3.5-flash-lite` |
| `GOOGLE_API_KEY` / `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` | Provider API key | — |
| `POSTGRES_URL` | Async SQLAlchemy connection string (PostgreSQL / Supabase / SQLite) | `postgresql+asyncpg://postgres:password@postgres:5432/sentinelmesh` |
| `NEO4J_URI` / `NEO4J_USERNAME` / `NEO4J_PASSWORD` | Neo4j Bolt URI & credentials | `bolt://neo4j:7687` |
| `REDIS_URL` | Redis URL for Celery broker | `redis://redis:6379/0` |
| `HINDSIGHT_ENABLED` / `HINDSIGHT_BASE_URL` / `HINDSIGHT_API_KEY` | Hindsight Cloud (`https://api.hindsight.ai`) or self-hosted URL | `https://api.hindsight.ai` |
| `GITHUB_TOKEN` / `GITHUB_REPO` | Optional GitHub MCP authentication & default `owner/repo` | — |
| `TERRAFORM_CLOUD_TOKEN` / `TERRAFORM_WORKSPACE` | Optional Terraform MCP token & workspace | — |
| `SECRET_KEY` / `APP_SECRETS_KEY` | JWT signing secret & Fernet key for encrypted user settings | — |

---

## Repository Structure

```text
sentinel-mesh/
├── backend/
│   ├── alembic/                 # PostgreSQL / Supabase migrations
│   ├── app/
│   │   ├── agents/              # IncidentOrchestrator + 12 specialist agents
│   │   ├── api/                 # FastAPI routers (auth, chat, documents, memory, settings, stream)
│   │   ├── core/                # LLM factory + fallback rotation, guardrails, utilities
│   │   ├── db/                  # SQLAlchemy models, async Postgres config, Neo4j driver & seed
│   │   ├── schemas/             # Pydantic request/response & SSE schemas
│   │   ├── services/            # Chat, Auth, Incident, Hindsight, Neo4j, Settings services
│   │   └── tasks/               # Celery worker & beat background jobs
│   ├── mcp_servers/             # MCP client manager, servers.json, Ops Inspector MCP server
│   ├── tests/                   # Pytest suite (agents, guardrails, API, Hindsight, DB)
│   ├── Dockerfile
│   ├── pyproject.toml
│   └── settings.py
├── frontend/
│   ├── app/
│   │   ├── (auth)/              # Login & registration pages
│   │   ├── chat/                # 3-pane SSE Command Console
│   │   ├── components/          # NavBar, ProfileMenu, AmbientBackdrop, TopologyGraph, Drawers
│   │   ├── contact/             # Support form
│   │   ├── help/                # Operator documentation
│   │   ├── lib/                 # Typed API/SSE client & agent catalog metadata
│   │   ├── profile/             # Operator identity & integration status
│   │   └── settings/            # Runtime LLM, GitHub MCP, Terraform MCP, Hindsight controls
│   └── Dockerfile
├── deploy/nginx/                # Reverse-proxy config for domainless production Docker deploys
├── supabase/                    # Supabase CLI config & SQL RLS schema migration
├── docker-compose.yml           # Local full-stack development compose
├── docker-compose.prod.yml      # Production compose (Supabase + Nginx + Hindsight)
├── DEPLOY.md                    # Supabase, Docker/Nginx, Render, Fly.io, and Vercel guide
├── render.yaml                  # Render blueprint
├── start.ps1 / start.sh         # One-command local dev launchers
└── .env.production.example
```

---

## Testing & Verification

```bash
# Backend unit & integration tests
cd backend && python -m pytest tests/ -v

# Frontend type-check, ESLint, and production build
cd frontend && npm run type-check && npm run lint && npm run build
```

---

## Production Deployment

SentinelMesh ships ready for domain-free or custom-domain production deployments across **Supabase PostgreSQL (with RLS)**, **Hindsight Cloud or self-hosted Docker**, **Docker Compose + Nginx**, **Render**, **Fly.io**, and **Vercel**.

See **[DEPLOY.md](DEPLOY.md)** for complete step-by-step instructions.
