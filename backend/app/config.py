from pathlib import Path

from pydantic import AliasChoices, Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ROOT / ".env", extra="ignore")

    app_name: str = "Waste-Hunter API"
    # Zero-config default: a local SQLite database so the app runs without
    # Supabase credentials. Set SUPABASE_DB_URL / DATABASE_URL to use Postgres.
    database_url: str = Field(
        default=f"sqlite:///{(ROOT / 'waste_hunter.db').as_posix()}",
        validation_alias=AliasChoices("SUPABASE_DB_URL", "DATABASE_URL"),
    )
    secret_key: str = "development-only-change-me"
    access_token_expire_minutes: int = 1440
    expiry_days_threshold: int = 3
    scheduler_enabled: bool = True
    seed_demo: bool = True
    groq_api_key: str | None = None
    groq_model: str = "llama-3.3-70b-versatile"

    @field_validator("database_url")
    @classmethod
    def normalise_database_url(cls, value: str) -> str:
        """Accept Supabase/Postgres URIs, plain SQLite paths, and SQLite URIs."""
        value = value.strip()
        if value.startswith("postgres://"):
            return f"postgresql+psycopg://{value.removeprefix('postgres://')}"
        if value.startswith("postgresql://"):
            return f"postgresql+psycopg://{value.removeprefix('postgresql://')}"
        if value.startswith("sqlite:///") or value.startswith("sqlite+pysqlite:///"):
            return value
        if value.endswith(".db") or value.endswith(".sqlite") or value.endswith(".sqlite3"):
            return f"sqlite:///{value}"
        raise ValueError(
            "DATABASE_URL must be a PostgreSQL URL or a SQLite file path. "
            "Leave it unset to use the bundled SQLite database."
        )


settings = Settings()
