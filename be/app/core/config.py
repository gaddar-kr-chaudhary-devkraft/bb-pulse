"""Application settings (read from repo-root .env and be/.env)."""
from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BE_DIR = Path(__file__).resolve().parents[2]
ROOT_DIR = BE_DIR.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(ROOT_DIR / ".env", BE_DIR / ".env"),
        extra="ignore",
    )

    azure_openai_endpoint: str
    azure_openai_api_key: str

    # Orchestrator-worker split from the article: a strong lead, cheaper/faster workers.
    lead_model: str = "gpt-5.5"
    worker_model: str = "gpt-5.2"
    citation_model: str = "gpt-5.2"
    search_model: str = "gpt-5.2"

    search_provider: str = "azure"  # azure | ddgs

    data_dir: Path = BE_DIR / "data"
    fe_dist_dir: Path = ROOT_DIR / "fe" / "dist"

    # Guardrails against runaway behaviour
    max_parallel_subagents: int = 5      # "3-5 subagents in parallel"
    max_lead_turns: int = 20
    max_subagent_turns: int = 40          # LLM turns per subagent (budgeted calls are capped separately)
    llm_timeout_s: float = 600.0          # high reasoning effort can think for several minutes
    fetch_timeout_s: float = 30.0
    fetch_max_chars: int = 7000           # fallback; effort profiles set page_chars

    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    # Optional regex for extra origins, e.g. Vercel preview URLs: https://.*\.vercel\.app
    cors_origin_regex: str | None = None

    @property
    def openai_base_url(self) -> str:
        return self.azure_openai_endpoint.rstrip("/") + "/openai/v1/"


@lru_cache
def get_settings() -> Settings:
    return Settings()
