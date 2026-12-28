from functools import lru_cache
from typing import Annotated, Literal

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


class Settings(BaseSettings):
    """Server configuration. Secrets (JWT, OpenRouter key) live only on the server."""

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "AI IELTS"
    environment: str = "development"  # development | production | test

    database_url: str = "postgresql+asyncpg://ielts:ielts@localhost:5432/ielts"

    # Auth
    jwt_secret: str = Field(default="change-me-in-production-please-32+chars")
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 60 * 24 * 7
    cookie_name: str = "ielts_session"
    cookie_secure: bool = False
    allow_registration: bool = True
    # Accounts registering or logging in with these emails become admins.
    admin_emails: Annotated[list[str], NoDecode] = []

    cors_origins: Annotated[list[str], NoDecode] = ["http://localhost:3000"]

    # OpenRouter (https://openrouter.ai). The key never leaves the server.
    openrouter_api_key: str = ""
    openrouter_base_url: str = "https://openrouter.ai/api/v1"
    # Text model: writing/speaking assessment, tutor, word explanations, study plans.
    openrouter_model: str = "openai/gpt-4.1-mini"
    # Audio-capable model for speech recognition (must accept `input_audio`).
    openrouter_audio_model: str = "google/gemini-2.5-flash"
    openrouter_site_url: str = "http://localhost:3000"
    # Where text answers come from: openrouter, lmstudio, magnitude, ollama or another kind known to ai_core.
    ai_provider: str = "openrouter"
    ai_base_url: str = ""  # empty: the usual address of that program
    ai_model: str = ""  # empty: the model that is loaded in the local program
    ai_api_key: str = ""  # not for OpenRouter, which has its own
    ai_local_host: str = "127.0.0.1"  # docker-compose sets host.docker.internal
    # Recordings are recognised by OPENROUTER_AUDIO_MODEL. With a local AI_PROVIDER they leave the
    # computer only when this is set to "openrouter".
    ai_audio_provider: Literal["", "openrouter"] = ""
    ai_daily_tokens_per_user: int = 0  # paid services only; 0: no limit
    ai_request_timeout: float = 120.0
    ai_rate_limit_per_minute: int = 20

    # Uploaded media (admin listening audio)
    media_dir: str = "media"
    max_speaking_audio_mb: int = 15
    max_media_upload_mb: int = 30

    # Load content/*.json into the database on startup (new slugs only).
    seed_on_startup: bool = True

    @field_validator("cors_origins", "admin_emails", mode="before")
    @classmethod
    def _split_list(cls, value):
        if isinstance(value, str):
            value = value.strip()
            if value.startswith("["):
                import json

                return json.loads(value)
            return [v.strip() for v in value.split(",") if v.strip()]
        return value

    @field_validator("admin_emails")
    @classmethod
    def _lower(cls, value: list[str]) -> list[str]:
        return [v.lower() for v in value]

    @model_validator(mode="after")
    def _refuse_weak_secrets_in_production(self):
        if self.environment == "production" and (len(self.jwt_secret) < 32 or self.jwt_secret.startswith("change-me")):
            raise ValueError("JWT_SECRET must be a random value of at least 32 characters in production")
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()
