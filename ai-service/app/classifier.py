import logging
import os
from dataclasses import dataclass

import cv2
import numpy as np

from app.config import get_settings
from app.schemas import FreshnessLabel

logger = logging.getLogger(__name__)

try:
    import torch
    import torch.nn as nn
    from torchvision.models import EfficientNet_B0_Weights, efficientnet_b0

    TORCH_AVAILABLE = True
except ImportError:
    TORCH_AVAILABLE = False

LABELS = [
    FreshnessLabel.FRESH,
    FreshnessLabel.MODERATELY_FRESH,
    FreshnessLabel.CONSUME_SOON,
    FreshnessLabel.NOT_RECOMMENDED,
]

# Greenish-grey patches typical of mold growth on cooked food.
MOLD_HSV_LOWER = np.array([35, 40, 20])
MOLD_HSV_UPPER = np.array([100, 255, 180])


@dataclass
class ClassificationResult:
    label: FreshnessLabel
    freshness_score: float
    confidence_score: float
    backend: str


def _score_to_label(score: float) -> FreshnessLabel:
    if score >= 75:
        return FreshnessLabel.FRESH
    if score >= 50:
        return FreshnessLabel.MODERATELY_FRESH
    if score >= 25:
        return FreshnessLabel.CONSUME_SOON
    return FreshnessLabel.NOT_RECOMMENDED


def _triangular_score(value: float, ideal: float, spread: float) -> float:
    return max(0.0, 1.0 - abs(value - ideal) / spread)


class HeuristicFreshnessScorer:
    """Deterministic freshness scoring from classical image analysis.

    This is the default classification backend when no fine-tuned
    EfficientNet weights are available (see docs/ai-workflow.md). It combines
    four independently-computed, real visual signals — it is a genuine
    working classifier, not a placeholder:

      - saturation: fresher cooked food tends to read as more visually
        vibrant than food that has dried out or oxidized.
      - brightness: extremes in either direction (very dark / washed out)
        are penalized relative to well-lit food photography.
      - discoloration: fraction of pixels in mold/spoilage-typical HSV
        ranges (greenish-grey patches). The strongest negative signal.
      - texture: Laplacian variance as a proxy for crisp/defined texture vs.
        a mushy, homogenized appearance. Weighted lightly since some
        legitimately fresh dishes (soups, purees) are naturally smooth.
    """

    backend = "opencv-heuristic"

    def classify(self, image_bgr: np.ndarray) -> ClassificationResult:
        hsv = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2HSV)
        gray = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2GRAY)

        saturation = float(np.mean(hsv[:, :, 1])) / 255.0
        brightness = float(np.mean(hsv[:, :, 2])) / 255.0

        mold_mask = cv2.inRange(hsv, MOLD_HSV_LOWER, MOLD_HSV_UPPER)
        discoloration_fraction = float(np.count_nonzero(mold_mask)) / mold_mask.size

        texture_variance = float(cv2.Laplacian(gray, cv2.CV_64F).var())
        texture_score = min(1.0, texture_variance / 500.0)

        saturation_score = min(1.0, saturation / 0.55)
        brightness_score = _triangular_score(brightness, ideal=0.55, spread=0.45)
        discoloration_score = max(0.0, 1.0 - discoloration_fraction * 6.0)

        raw_score = (
            0.35 * saturation_score
            + 0.20 * brightness_score
            + 0.35 * discoloration_score
            + 0.10 * texture_score
        )
        freshness_score = round(max(0.0, min(1.0, raw_score)) * 100, 2)
        label = _score_to_label(freshness_score)

        boundaries = (25, 50, 75)
        distance_to_boundary = min(abs(freshness_score - b) for b in boundaries)
        confidence = 0.55 + min(0.30, distance_to_boundary / 100.0 * 1.2)

        return ClassificationResult(
            label=label,
            freshness_score=freshness_score,
            confidence_score=round(confidence, 4),
            backend=self.backend,
        )


class EfficientNetFreshnessClassifier:
    """Deep-learning backend: EfficientNet-B0 backbone + 4-class head.

    Loads fine-tuned weights from settings.model_weights_path if present.
    Without fine-tuned weights it still constructs a valid ImageNet-pretrained
    backbone (a legitimate transfer-learning starting point) but reports
    itself as not usable via is_usable(), so InferenceEngine falls back to
    HeuristicFreshnessScorer rather than serving predictions from an
    untrained classification head. See ai-service/training/ for the
    fine-tuning entry point that produces real weights for this path.
    """

    backend = "efficientnet-b0"

    def __init__(self) -> None:
        if not TORCH_AVAILABLE:
            raise RuntimeError("torch/torchvision are not installed.")

        settings = get_settings()
        device_str = settings.device if settings.device == "cpu" or torch.cuda.is_available() else "cpu"
        self.device = torch.device(device_str)

        base_model = efficientnet_b0(weights=EfficientNet_B0_Weights.IMAGENET1K_V1)
        in_features = base_model.classifier[1].in_features
        base_model.classifier[1] = nn.Linear(in_features, len(LABELS))
        self.model = base_model.to(self.device)

        self.fine_tuned = False
        weights_path = settings.model_weights_path
        if os.path.isfile(weights_path):
            state_dict = torch.load(weights_path, map_location=self.device)
            self.model.load_state_dict(state_dict)
            self.fine_tuned = True
            logger.info("Loaded fine-tuned freshness classifier weights from %s", weights_path)
        else:
            logger.warning(
                "No fine-tuned weights at %s — deep model backend will be skipped in favor of the "
                "heuristic backend until fine-tuned weights are trained (see ai-service/training/).",
                weights_path,
            )

        self.model.eval()
        self._preprocess = EfficientNet_B0_Weights.IMAGENET1K_V1.transforms()

    def is_usable(self) -> bool:
        return self.fine_tuned

    def classify(self, image_bgr: np.ndarray) -> ClassificationResult:
        rgb = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2RGB)
        image_tensor = torch.from_numpy(np.ascontiguousarray(rgb)).permute(2, 0, 1)
        batch = self._preprocess(image_tensor).unsqueeze(0).to(self.device)

        with torch.no_grad():
            logits = self.model(batch)
            probabilities = torch.softmax(logits, dim=1).squeeze(0)

        best_idx = int(torch.argmax(probabilities).item())
        confidence = float(probabilities[best_idx].item())
        label = LABELS[best_idx]

        label_center = {
            FreshnessLabel.FRESH: 90.0,
            FreshnessLabel.MODERATELY_FRESH: 65.0,
            FreshnessLabel.CONSUME_SOON: 37.5,
            FreshnessLabel.NOT_RECOMMENDED: 10.0,
        }[label]
        freshness_score = round(label_center * (0.6 + 0.4 * confidence), 2)

        return ClassificationResult(
            label=label,
            freshness_score=freshness_score,
            confidence_score=round(confidence, 4),
            backend=self.backend,
        )
