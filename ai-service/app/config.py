from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    model_weights_path: str = "models/freshness_efficientnet.pt"
    device: str = "cpu"
    max_image_dim: int = 640
    min_food_region_area_fraction: float = 0.04
    log_level: str = "INFO"


@lru_cache
def get_settings() -> Settings:
    return Settings()
