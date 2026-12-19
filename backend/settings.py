from __future__ import annotations

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # App Identity
    APP_NAME: str = "SentinelMesh"
    APP_VERSION: str = "1.0.0"

    # LLM provider selection
    LLM_PROVIDER: str = "openai"
    LLM_MODEL: str = "gpt-4o"
    LLM_TEMPERATURE: float = 0.0
    LLM_STREAMING: bool = True
    LLM_MAX_RETRIES: int = 1
    LLM_TIMEOUT: float = 12.0

    # OpenAI / Azure-compatible
    OPENAI_API_KEY: str = ""
    OPENAI_BASE_URL: str = "https://api.openai.com/v1"
    OPENAI_MODEL: str = "gpt-4o"

    # Anthropic
    ANTHROPIC_API_KEY: str = ""
    ANTHROPIC_MODEL: str = "claude-3-5-sonnet-20241022"

    # Google Generative AI
    GOOGLE_API_KEY: str = ""
    GOOGLE_MODEL: str = "gemini-3.5-flash-lite"

    # OAuth clients
    GOOGLE_OAUTH_CLIENT_ID: str = ""
    GOOGLE_OAUTH_CLIENT_SECRET: str = ""
    GITHUB_OAUTH_CLIENT_ID: str = ""
    GITHUB_OAUTH_CLIENT_SECRET: str = ""

    # Logging
    LOG_DIR: str = "logs"

    # Neo4j
    NEO4J_URI: str = "bolt://neo4j:7687"
    NEO4J_USERNAME: str = "neo4j"
    NEO4J_PASSWORD: str = "password"

    # Relational DB (supports PostgreSQL or local async SQLite for standalone dev)
    POSTGRES_URL: str = Field(
        default="postgresql+asyncpg://postgres:password@postgres:5432/sentinelmesh",
    )

    # Redis / Celery
    REDIS_URL: str = "redis://redis:6379/0"
    CELERY_BROKER_URL: str = "redis://redis:6379/0"
    CELERY_RESULT_BACKEND: str = "redis://redis:6379/1"

    # Auth / JWT
    SECRET_KEY: str = "change-me-in-production-use-openssl-rand-hex-32"
    APP_SECRETS_KEY: str = ""
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # CORS
    ALLOWED_ORIGINS: str = "http://localhost:3000"

    # Security / Guardrails
    ENABLE_PII_SCRUBBING: bool = True
    ENABLE_PROMPT_INJECTION_PROTECTION: bool = True
    MAX_QUERY_LENGTH: int = 4000

    # GitHub MCP
    GITHUB_TOKEN: str = ""
    GITHUB_REPO: str = ""

    # Terraform MCP / Terraform Cloud
    TERRAFORM_CLOUD_TOKEN: str = ""
    TERRAFORM_WORKSPACE: str = ""

    # Hindsight AI Agent Memory (https://hindsight.vectorize.io/)
    HINDSIGHT_ENABLED: bool = True
    HINDSIGHT_BASE_URL: str = "https://api.hindsight.vectorize.io"
    HINDSIGHT_API_KEY: str = ""
    HINDSIGHT_BANK_ID: str = "sentinel-mesh-sre"
    HINDSIGHT_RECALL_BUDGET: str = "low"

    model_config = SettingsConfigDict(
        env_file=".env", env_file_encoding="utf-8", case_sensitive=False, extra="ignore"
    )

    @property
    def allowed_origins_list(self) -> list[str]:
        return [o.strip() for o in self.ALLOWED_ORIGINS.split(",") if o.strip()]


settings = Settings()
