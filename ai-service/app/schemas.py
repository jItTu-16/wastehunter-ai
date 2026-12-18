from enum import Enum

from pydantic import BaseModel, Field


class FreshnessLabel(str, Enum):
    FRESH = "fresh"
    MODERATELY_FRESH = "moderately_fresh"
    CONSUME_SOON = "consume_soon"
    NOT_RECOMMENDED = "not_recommended"


class PredictionOut(BaseModel):
    freshness_label: FreshnessLabel
    freshness_score: float = Field(ge=0, le=100)
    confidence_score: float = Field(ge=0, le=1)
    estimated_safe_hours: float = Field(ge=0)
    detected_food: bool
    inference_backend: str


class HealthOut(BaseModel):
    status: str
    deep_model_loaded: bool
    detector_backend: str
