import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, File, HTTPException, UploadFile

from app.config import get_settings
from app.inference import InferenceEngine
from app.schemas import HealthOut, PredictionOut

logging.basicConfig(level=get_settings().log_level.upper())
logger = logging.getLogger(__name__)

engine: InferenceEngine | None = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    global engine
    logger.info("Loading inference engine...")
    engine = InferenceEngine()
    logger.info("Inference engine ready (deep_model_loaded=%s)", engine.deep_model_loaded)
    yield


app = FastAPI(
    title="FreshShare AI — Freshness Inference Service",
    description="Image-based cooked-food freshness detection: preprocessing, food-region localization, and classification.",
    version="1.0.0",
    lifespan=lifespan,
)


@app.get("/health", response_model=HealthOut, tags=["health"])
def health_check() -> HealthOut:
    if engine is None:
        return HealthOut(status="starting", deep_model_loaded=False, detector_backend="unknown")
    return HealthOut(
        status="ok", deep_model_loaded=engine.deep_model_loaded, detector_backend=engine.detector.backend
    )


@app.post("/predict", response_model=PredictionOut, tags=["inference"])
async def predict(image: UploadFile = File(...)) -> PredictionOut:
    if engine is None:
        raise HTTPException(status_code=503, detail="Inference engine is not ready yet.")

    if image.content_type not in {"image/jpeg", "image/png", "image/webp"}:
        raise HTTPException(status_code=422, detail=f"Unsupported image type '{image.content_type}'.")

    content = await image.read()
    if not content:
        raise HTTPException(status_code=422, detail="Uploaded image is empty.")

    try:
        return engine.predict(content)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
