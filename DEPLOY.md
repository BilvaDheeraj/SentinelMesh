# SentinelMesh Deployment Guide (Domain-Free Ready)

Everything is configured to deploy immediately using either **Docker Compose + Nginx (VPS / EC2 / DigitalOcean)** or **Managed Cloud PaaS (Supabase + Render / Fly.io + Vercel)** without requiring a custom domain. You can attach a domain + TLS later at any time.

---

## 1. Supabase Database Setup

1. Create a Supabase project (or let the agent provision/apply via Supabase MCP).
2. Run the database schema using **either**:
   - **Alembic** (automatically runs on backend container startup):
     ```bash
     alembic upgrade head
     ```
   - **Supabase SQL / CLI**:
     ```bash
     supabase db push
     ```
     Migration file: `supabase/migrations/20261218000000_sentinelmesh_schema.sql`
3. Copy your **Session or Transaction Pooler** connection string from Supabase (`Settings -> Database -> Connection string`):
   - `POSTGRES_URL=postgresql+asyncpg://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres`
   - `backend/app/db/postgres.py` automatically configures `ssl="require"` and `statement_cache_size=0` for Supabase poolers.
   - Row-Level Security (RLS) is enabled on all `public` tables (`users`, `user_settings`, `chats`, `messages`, `agent_executions`).

---

## 2. Hindsight Memory Setup

Choose **Self-Hosted Docker** or **Hindsight Cloud**:

- **Self-Hosted (Docker):** Included in `docker-compose.yml` and `docker-compose.prod.yml` (`ghcr.io/vectorize-io/hindsight:latest`, port `8888` API / `9999` Web UI).
  - Set `HINDSIGHT_BASE_URL=http://hindsight:8888` and `OPENAI_API_KEY=...` (or `HINDSIGHT_API_LLM_PROVIDER` + `HINDSIGHT_API_LLM_API_KEY`).
- **Hindsight Cloud:**
  - Set `HINDSIGHT_BASE_URL=https://api.hindsight.vectorize.io` and `HINDSIGHT_API_KEY=hsk_...`.

---

## 3. Deploy with Docker Compose + Nginx (Single Server / VPS, No Domain Needed)

1. Copy `.env.production.example` to `.env.production` and fill in `POSTGRES_URL`, `SECRET_KEY`, `APP_SECRETS_KEY`, `NEO4J_PASSWORD`, and your LLM API key.
2. Start the production stack:
   ```bash
   docker compose --env-file .env.production -f docker-compose.prod.yml up -d --build
   ```
3. Seed the Neo4j service topology graph once:
   ```bash
   docker compose --env-file .env.production -f docker-compose.prod.yml exec backend python -m app.db.neo4j_seed
   ```
4. Access your deployment directly via `http://<SERVER_PUBLIC_IP>/` (Nginx routes `/` to Next.js and `/api/` + `/health` + `/docs` to FastAPI with SSE buffering disabled).

---

## 4. Deploy to Managed Cloud (Render / Fly.io + Vercel, No Domain Needed)

- **Render Blueprint:** Connect this repo in Render (`render.yaml` provisions Backend, Celery Worker, Frontend, and Redis on `*.onrender.com` URLs).
- **Vercel + Fly.io:**
  - Deploy `backend/` to Fly.io using `backend/fly.toml` (`fly launch` + `fly secrets set POSTGRES_URL=... SECRET_KEY=... APP_SECRETS_KEY=... OPENAI_API_KEY=...`).
  - Deploy `frontend/` to Vercel (`frontend/vercel.json`) with `NEXT_PUBLIC_API_URL=https://<your-fly-or-render-backend-url>`.

---

## 5. Adding a Domain Later

When you acquire a domain:
1. Point an `A` record to your server IP (or CNAME to Render/Vercel/Fly).
2. Update `ALLOWED_ORIGINS` in `.env.production` to `https://yourdomain.com`.
3. Add Certbot/Caddy/Cloudflare TLS in front of port `80` / `443`.
