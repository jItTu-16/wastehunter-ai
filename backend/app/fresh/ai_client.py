import logging

import httpx
from pydantic import BaseModel

from app.config import settings
from app.fresh.exceptions import AIServiceError
from app.fresh.schemas import FreshnessLabel

logger = logging.getLogger(__name__)


class FreshnessPrediction(BaseModel):
    freshness_label: FreshnessLabel
    freshness_score: float
    confidence_score: float
    estimated_safe_hours: float
    detected_food: bool


class AIClient:
    def __init__(self) -> None:
        self.base_url = settings.ai_service_url
        self.timeout = settings.ai_service_timeout_seconds

    async def predict_freshness(self, *, filename: str, content: bytes, content_type: str) -> FreshnessPrediction:
        url = f"{self.base_url}/predict"
        files = {"image": (filename, content, content_type)}

        try:
            async with httpx.AsyncClient(timeout=self.timeout) as client:
                response = await client.post(url, files=files)
        except httpx.HTTPError as exc:
            logger.error("AI service call failed: %s", exc)
            raise AIServiceError("Could not reach the AI freshness prediction service.") from exc

        if response.status_code != 200:
            logger.error("AI service returned %s: %s", response.status_code, response.text)
            raise AIServiceError("AI freshness prediction service returned an error.")

        data = response.json()
        return FreshnessPrediction.model_validate(data)
