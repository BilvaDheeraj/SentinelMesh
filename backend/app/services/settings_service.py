from __future__ import annotations

import os

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.secrets import decrypt_secret, encrypt_secret
from app.db.models import User, UserSettings
from app.schemas.settings import (
    GitHubConfigPayload,
    HindsightConfigPayload,
    LLMConfigPayload,
    SettingsResponse,
    TerraformConfigPayload,
    UserPreferencesPayload,
    UserPreferencesResponse,
)
from logger import logger
from settings import settings


class SettingsService:
    def __init__(self, db: AsyncSession | None = None) -> None:
        self._db = db

    def apply_llm(self, payload: LLMConfigPayload) -> None:
        provider = (payload.provider or settings.LLM_PROVIDER).lower()
        settings.LLM_PROVIDER = provider

        if payload.api_key:
            if provider == "openai":
                settings.OPENAI_API_KEY = payload.api_key
                os.environ["OPENAI_API_KEY"] = payload.api_key
            elif provider == "anthropic":
                settings.ANTHROPIC_API_KEY = payload.api_key
                os.environ["ANTHROPIC_API_KEY"] = payload.api_key
            elif provider == "google":
                settings.GOOGLE_API_KEY = payload.api_key
                os.environ["GOOGLE_API_KEY"] = payload.api_key
                os.environ["GEMINI_API_KEY"] = payload.api_key

        settings.OPENAI_BASE_URL = payload.base_url
        if payload.base_url:
            os.environ["OPENAI_BASE_URL"] = payload.base_url
            os.environ["OPENAI_API_BASE"] = payload.base_url
        else:
            os.environ.pop("OPENAI_BASE_URL", None)
            os.environ.pop("OPENAI_API_BASE", None)

        if payload.model_name:
            settings.LLM_MODEL = payload.model_name

        settings.LLM_TEMPERATURE = payload.temperature
        settings.LLM_MAX_RETRIES = payload.max_retries

    def apply_github(self, payload: GitHubConfigPayload, oauth_token: str = "") -> None:
        token = oauth_token if payload.github_use_oauth and oauth_token else payload.github_token
        if token:
            settings.GITHUB_TOKEN = token
            os.environ["GITHUB_TOKEN"] = token
            os.environ["GITHUB_PERSONAL_ACCESS_TOKEN"] = token

        if payload.github_repo:
            settings.GITHUB_REPO = payload.github_repo
            os.environ["GITHUB_REPO"] = payload.github_repo

    def apply_terraform(self, payload: TerraformConfigPayload) -> None:
        if payload.terraform_token:
            settings.TERRAFORM_CLOUD_TOKEN = payload.terraform_token
            os.environ["TERRAFORM_CLOUD_TOKEN"] = payload.terraform_token
            os.environ["TF_TOKEN_app_terraform_io"] = payload.terraform_token

        if payload.terraform_workspace:
            settings.TERRAFORM_WORKSPACE = payload.terraform_workspace
            os.environ["TERRAFORM_WORKSPACE"] = payload.terraform_workspace

    def apply_hindsight(self, payload: HindsightConfigPayload) -> None:
        settings.HINDSIGHT_ENABLED = payload.enabled
        if payload.base_url:
            settings.HINDSIGHT_BASE_URL = payload.base_url.rstrip("/")
            os.environ["HINDSIGHT_BASE_URL"] = settings.HINDSIGHT_BASE_URL
        settings.HINDSIGHT_API_KEY = payload.api_key
        if payload.api_key:
            os.environ["HINDSIGHT_API_KEY"] = payload.api_key
        else:
            os.environ.pop("HINDSIGHT_API_KEY", None)
        if payload.bank_id:
            settings.HINDSIGHT_BANK_ID = payload.bank_id
            os.environ["HINDSIGHT_BANK_ID"] = payload.bank_id
        if payload.recall_budget:
            settings.HINDSIGHT_RECALL_BUDGET = payload.recall_budget

    async def get_or_create_user_settings(self, user: User) -> UserSettings:
        if self._db is None:
            raise RuntimeError("Database session is required for persisted preferences.")

        result = await self._db.execute(select(UserSettings).where(UserSettings.user_id == user.id))
        row = result.scalar_one_or_none()
        if row:
            return row

        row = UserSettings(user_id=user.id)
        self._db.add(row)
        await self._db.commit()
        await self._db.refresh(row)
        return row

    async def get_preferences(self, user: User) -> UserPreferencesResponse:
        row = await self.get_or_create_user_settings(user)
        oauth_token = decrypt_secret(user.oauth_access_token_encrypted)
        github_oauth_connected = user.oauth_provider == "github" and bool(oauth_token)

        return UserPreferencesResponse(
            user_id=str(user.id),
            llm=LLMConfigPayload(
                provider=row.llm_provider,
                api_key=decrypt_secret(row.llm_api_key_encrypted),
                base_url=row.llm_base_url,
                model_name=row.llm_model_name,
                temperature=row.llm_temperature,
                max_retries=row.llm_max_retries,
            ),
            github=GitHubConfigPayload(
                github_token=decrypt_secret(row.github_token_encrypted),
                github_repo=row.github_repo,
                github_use_oauth=row.github_use_oauth and github_oauth_connected,
                github_oauth_connected=github_oauth_connected,
            ),
            terraform=TerraformConfigPayload(
                terraform_token=decrypt_secret(row.terraform_token_encrypted),
                terraform_workspace=row.terraform_workspace,
            ),
            hindsight=HindsightConfigPayload(
                enabled=row.hindsight_enabled,
                base_url=row.hindsight_base_url,
                api_key=decrypt_secret(row.hindsight_api_key_encrypted),
                bank_id=row.hindsight_bank_id,
                recall_budget=row.hindsight_recall_budget or settings.HINDSIGHT_RECALL_BUDGET,
            ),
        )

    async def save_preferences(
        self,
        user: User,
        payload: UserPreferencesPayload,
    ) -> UserPreferencesResponse:
        if self._db is None:
            raise RuntimeError("Database session is required for persisted preferences.")

        row = await self.get_or_create_user_settings(user)
        row.llm_provider = payload.llm.provider
        row.llm_api_key_encrypted = (
            encrypt_secret(payload.llm.api_key) if payload.llm.api_key else ""
        )
        row.llm_base_url = payload.llm.base_url
        row.llm_model_name = payload.llm.model_name
        row.llm_temperature = payload.llm.temperature
        row.llm_max_retries = payload.llm.max_retries

        row.github_token_encrypted = (
            encrypt_secret(payload.github.github_token) if payload.github.github_token else ""
        )
        row.github_repo = payload.github.github_repo
        row.github_use_oauth = payload.github.github_use_oauth

        row.terraform_token_encrypted = (
            encrypt_secret(payload.terraform.terraform_token)
            if payload.terraform.terraform_token
            else ""
        )
        row.terraform_workspace = payload.terraform.terraform_workspace

        row.hindsight_enabled = payload.hindsight.enabled
        row.hindsight_base_url = payload.hindsight.base_url
        row.hindsight_api_key_encrypted = (
            encrypt_secret(payload.hindsight.api_key) if payload.hindsight.api_key else ""
        )
        row.hindsight_bank_id = payload.hindsight.bank_id
        row.hindsight_recall_budget = payload.hindsight.recall_budget or "mid"

        await self._db.commit()
        await self._db.refresh(row)

        oauth_token = decrypt_secret(user.oauth_access_token_encrypted)
        self.apply_llm(payload.llm)
        self.apply_github(payload.github, oauth_token=oauth_token)
        self.apply_terraform(payload.terraform)
        self.apply_hindsight(payload.hindsight)

        return await self.get_preferences(user)

    def update_runtime_llm(self, payload: LLMConfigPayload) -> SettingsResponse:
        self.apply_llm(payload)
        logger.info(
            f"[Settings] Runtime LLM config updated provider={payload.provider} model={payload.model_name}"
        )
        return SettingsResponse(
            status="ok", message="LLM configuration applied to running process."
        )

    def update_runtime_github(self, payload: GitHubConfigPayload) -> SettingsResponse:
        self.apply_github(payload)
        logger.info("[Settings] Runtime GitHub configuration updated.")
        return SettingsResponse(status="ok", message="GitHub configuration applied.")

    def update_runtime_terraform(self, payload: TerraformConfigPayload) -> SettingsResponse:
        self.apply_terraform(payload)
        logger.info("[Settings] Runtime Terraform configuration updated.")
        return SettingsResponse(status="ok", message="Terraform configuration applied.")

    def update_runtime_hindsight(self, payload: HindsightConfigPayload) -> SettingsResponse:
        self.apply_hindsight(payload)
        logger.info(
            f"[Settings] Runtime Hindsight config updated enabled={payload.enabled} base_url={payload.base_url} bank={payload.bank_id}"
        )
        return SettingsResponse(status="ok", message="Hindsight memory configuration applied.")
