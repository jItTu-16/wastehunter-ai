from pathlib import Path
from pydantic import AliasChoices, Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
ROOT = Path(__file__).resolve().parents[2]
class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ROOT / ".env", extra="ignore")
    app_name: str = "Waste-Hunter API"
    database_url: str = Field(validation_alias=AliasChoices("SUPABASE_DB_URL", "DATABASE_URL"))
    secret_key: str = "development-only-change-me"
    access_token_expire_minutes: int = 1440
    expiry_days_threshold: int = 3
    groq_api_key: str | None = None
    groq_model: str = "llama-3.3-70b-versatile"

    @field_validator("database_url")
    @classmethod
    def use_postgres_connection(cls, value: str) -> str:
        """Accept Supabase's Postgres URI formats and select the psycopg driver."""
        if value.startswith("postgres://"):
            value = f"postgresql+psycopg://{value.removeprefix('postgres://')}"
        elif value.startswith("postgresql://"):
            value = f"postgresql+psycopg://{value.removeprefix('postgresql://')}"

        if not value.startswith("postgresql+psycopg://"):
            raise ValueError("SUPABASE_DB_URL must be a Supabase PostgreSQL connection URL")
        return value
settings = Settings()
