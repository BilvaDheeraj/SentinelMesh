-- SentinelMesh Complete Schema for Supabase PostgreSQL
-- Matches SQLAlchemy models & Alembic revisions (init -> v4)
-- Enables Row-Level Security on all public tables so PostgREST Data API
-- cannot expose operator credentials or incident transcripts.

CREATE TABLE IF NOT EXISTS public.users (
    id UUID PRIMARY KEY,
    email VARCHAR(320) NOT NULL,
    username VARCHAR(64) NOT NULL,
    hashed_password VARCHAR(128),
    oauth_provider VARCHAR(50),
    oauth_subject VARCHAR(255),
    oauth_access_token_encrypted TEXT NOT NULL DEFAULT '',
    is_active BOOLEAN NOT NULL DEFAULT true,
    is_verified BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_users_oauth_identity UNIQUE (oauth_provider, oauth_subject)
);

CREATE UNIQUE INDEX IF NOT EXISTS ix_users_email ON public.users (email);
CREATE UNIQUE INDEX IF NOT EXISTS ix_users_username ON public.users (username);

CREATE TABLE IF NOT EXISTS public.user_settings (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL UNIQUE REFERENCES public.users (id) ON DELETE CASCADE,
    llm_provider VARCHAR(50) NOT NULL DEFAULT 'openai',
    llm_api_key_encrypted TEXT NOT NULL DEFAULT '',
    llm_base_url TEXT NOT NULL DEFAULT '',
    llm_model_name VARCHAR(255) NOT NULL DEFAULT 'gpt-4o',
    llm_temperature DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    llm_max_retries INTEGER NOT NULL DEFAULT 3,
    github_token_encrypted TEXT NOT NULL DEFAULT '',
    github_repo VARCHAR(500) NOT NULL DEFAULT '',
    github_use_oauth BOOLEAN NOT NULL DEFAULT false,
    terraform_token_encrypted TEXT NOT NULL DEFAULT '',
    terraform_workspace VARCHAR(255) NOT NULL DEFAULT '',
    hindsight_enabled BOOLEAN NOT NULL DEFAULT true,
    hindsight_base_url TEXT NOT NULL DEFAULT 'https://api.hindsight.vectorize.io',
    hindsight_api_key_encrypted TEXT NOT NULL DEFAULT '',
    hindsight_bank_id VARCHAR(255) NOT NULL DEFAULT 'sentinel-mesh-sre',
    hindsight_recall_budget VARCHAR(20) NOT NULL DEFAULT 'mid',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.chats (
    id UUID PRIMARY KEY,
    user_id UUID REFERENCES public.users (id) ON DELETE SET NULL,
    title VARCHAR(500),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_chats_user_id ON public.chats (user_id);

CREATE TABLE IF NOT EXISTS public.messages (
    id UUID PRIMARY KEY,
    chat_id UUID NOT NULL REFERENCES public.chats (id) ON DELETE CASCADE,
    role VARCHAR(50) NOT NULL,
    content TEXT NOT NULL,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_messages_chat_id ON public.messages (chat_id);

CREATE TABLE IF NOT EXISTS public.agent_executions (
    id UUID PRIMARY KEY,
    chat_id UUID NOT NULL REFERENCES public.chats (id) ON DELETE CASCADE,
    step_name VARCHAR(255) NOT NULL,
    status VARCHAR(50) NOT NULL,
    payload TEXT,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_agent_executions_chat_id ON public.agent_executions (chat_id);

-- Security: Enable Row Level Security on every exposed public table
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_executions ENABLE ROW LEVEL SECURITY;

-- Restrict direct Data API access; FastAPI backend uses the Postgres / service connection
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        REVOKE ALL ON TABLE public.users, public.user_settings, public.chats, public.messages, public.agent_executions FROM anon, authenticated;
    END IF;
END $$;
