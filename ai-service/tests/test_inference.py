import cv2
import numpy as np
import pytest
from fastapi.testclient import TestClient

from app.classifier import HeuristicFreshnessScorer
from app.detector import FoodDetector
from app.main import app
from app.preprocessing import decode_image, resize_to_max_dim
from app.schemas import FreshnessLabel


def _encode_jpeg(image_bgr: np.ndarray) -> bytes:
    success, buffer = cv2.imencode(".jpg", image_bgr)
    assert success
    return buffer.tobytes()


def _vibrant_food_image(size: int = 300) -> np.ndarray:
    """A saturated, bright, textured synthetic 'food' image (should score high)."""
    rng = np.random.default_rng(42)
    image = np.zeros((size, size, 3), dtype=np.uint8)
    image[:, :, 2] = 200  # strong red channel (BGR: R high)
    image[:, :, 1] = 120
    noise = rng.integers(0, 40, size=(size, size, 3), dtype=np.uint8)
    image = cv2.add(image, noise)
    cv2.rectangle(image, (60, 60), (240, 240), (30, 60, 220), thickness=-1)
    return image


def _blank_image(size: int = 300) -> np.ndarray:
    return np.full((size, size, 3), 128, dtype=np.uint8)


def _moldy_image(size: int = 300) -> np.ndarray:
    """A dull greenish-grey image within the mold HSV heuristic range."""
    image = np.zeros((size, size, 3), dtype=np.uint8)
    image[:, :, 0] = 90   # B
    image[:, :, 1] = 110  # G
    image[:, :, 2] = 70   # R -> greyish green in BGR
    return image


def test_decode_image_rejects_invalid_bytes() -> None:
    with pytest.raises(ValueError):
        decode_image(b"not-an-image")


def test_resize_to_max_dim_shrinks_large_image() -> None:
    image = np.zeros((1000, 500, 3), dtype=np.uint8)
    resized = resize_to_max_dim(image, max_dim=200)
    assert max(resized.shape[:2]) == 200


def test_resize_to_max_dim_leaves_small_image_unchanged() -> None:
    image = np.zeros((100, 80, 3), dtype=np.uint8)
    resized = resize_to_max_dim(image, max_dim=200)
    assert resized.shape == image.shape


def test_detector_rejects_blank_image() -> None:
    result = FoodDetector().detect(_blank_image())
    assert result.found is False


def test_detector_finds_region_in_textured_image() -> None:
    result = FoodDetector().detect(_vibrant_food_image())
    assert result.found is True
    assert result.bbox is not None


def test_heuristic_scorer_rates_vibrant_image_higher_than_moldy() -> None:
    scorer = HeuristicFreshnessScorer()
    vibrant_result = scorer.classify(_vibrant_food_image())
    moldy_result = scorer.classify(_moldy_image())

    assert vibrant_result.freshness_score > moldy_result.freshness_score
    assert moldy_result.label in {FreshnessLabel.CONSUME_SOON, FreshnessLabel.NOT_RECOMMENDED}


def test_heuristic_scorer_confidence_in_valid_range() -> None:
    result = HeuristicFreshnessScorer().classify(_vibrant_food_image())
    assert 0.0 <= result.confidence_score <= 1.0


def test_health_endpoint() -> None:
    with TestClient(app) as client:
        response = client.get("/health")
        assert response.status_code == 200
        assert response.json()["status"] == "ok"


def test_predict_endpoint_returns_valid_schema_for_vibrant_image() -> None:
    with TestClient(app) as client:
        image_bytes = _encode_jpeg(_vibrant_food_image())
        response = client.post("/predict", files={"image": ("food.jpg", image_bytes, "image/jpeg")})

        assert response.status_code == 200
        body = response.json()
        assert body["detected_food"] is True
        assert body["freshness_label"] in [label.value for label in FreshnessLabel]
        assert 0 <= body["freshness_score"] <= 100
        assert 0 <= body["confidence_score"] <= 1
        assert body["estimated_safe_hours"] >= 0


def test_predict_endpoint_rejects_blank_image() -> None:
    with TestClient(app) as client:
        image_bytes = _encode_jpeg(_blank_image())
        response = client.post("/predict", files={"image": ("blank.jpg", image_bytes, "image/jpeg")})

        assert response.status_code == 200
        assert response.json()["detected_food"] is False


def test_predict_endpoint_rejects_unsupported_content_type() -> None:
    with TestClient(app) as client:
        response = client.post("/predict", files={"image": ("food.gif", b"not-real", "image/gif")})
        assert response.status_code == 422
