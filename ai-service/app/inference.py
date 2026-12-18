import logging

from app.classifier import TORCH_AVAILABLE, EfficientNetFreshnessClassifier, HeuristicFreshnessScorer
from app.detector import FoodDetector, crop_to_bbox
from app.preprocessing import preprocess
from app.schemas import FreshnessLabel, PredictionOut
from app.utils import estimate_safe_hours

logger = logging.getLogger(__name__)


class InferenceEngine:
    """Wires preprocessing -> detection -> classification -> estimation.

    Instantiated once at application startup (model loading is expensive)
    and reused across requests.
    """

    def __init__(self) -> None:
        self.detector = FoodDetector()
        self.heuristic_classifier = HeuristicFreshnessScorer()

        self.deep_classifier: EfficientNetFreshnessClassifier | None = None
        if TORCH_AVAILABLE:
            try:
                candidate = EfficientNetFreshnessClassifier()
                if candidate.is_usable():
                    self.deep_classifier = candidate
            except Exception:
                logger.exception("Failed to initialize deep-learning classifier; using heuristic backend only.")

    @property
    def deep_model_loaded(self) -> bool:
        return self.deep_classifier is not None

    def predict(self, image_bytes: bytes) -> PredictionOut:
        image = preprocess(image_bytes)

        detection = self.detector.detect(image)
        if not detection.found:
            return PredictionOut(
                freshness_label=FreshnessLabel.NOT_RECOMMENDED,
                freshness_score=0.0,
                confidence_score=0.0,
                estimated_safe_hours=0.0,
                detected_food=False,
                inference_backend=self.detector.backend,
            )

        cropped = crop_to_bbox(image, detection.bbox)
        if cropped.size == 0:
            cropped = image

        classifier = self.deep_classifier if self.deep_classifier is not None else self.heuristic_classifier
        result = classifier.classify(cropped)

        safe_hours = estimate_safe_hours(result.label, result.freshness_score, result.confidence_score)

        return PredictionOut(
            freshness_label=result.label,
            freshness_score=result.freshness_score,
            confidence_score=result.confidence_score,
            estimated_safe_hours=safe_hours,
            detected_food=True,
            inference_backend=f"{detection.backend}+{result.backend}",
        )
