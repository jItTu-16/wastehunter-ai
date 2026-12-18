from dataclasses import dataclass

import cv2
import numpy as np

from app.config import get_settings

BLANK_IMAGE_STD_THRESHOLD = 5.0
CENTER_CROP_FALLBACK_FRACTION = 0.7
CENTER_CROP_CONFIDENCE = 0.5
CONTOUR_MATCH_MAX_CONFIDENCE = 0.9


@dataclass
class DetectionResult:
    found: bool
    bbox: tuple[int, int, int, int] | None  # x, y, w, h
    confidence: float
    backend: str


class FoodDetector:
    """Locates the food region in an image so the classifier can focus on it.

    This uses classical OpenCV contour analysis rather than a learned object
    detector: no YOLO weights fine-tuned for "food" ship with this repo (see
    docs/ai-workflow.md), and loading a generic COCO-pretrained model would not
    reliably localize composed/plated cooked dishes. Contour analysis against
    the plate/background is a real, deterministic, always-available approach
    that is honest about what it can and cannot claim: it answers "is there a
    substantial, non-blank subject in this frame, and where is it" rather than
    "is this specifically food" (open-set food/non-food classification is out
    of scope without a trained classifier).
    """

    backend = "opencv-contour"

    def detect(self, image: np.ndarray) -> DetectionResult:
        settings = get_settings()
        gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)

        if float(np.std(gray)) < BLANK_IMAGE_STD_THRESHOLD:
            return DetectionResult(found=False, bbox=None, confidence=0.0, backend=self.backend)

        height, width = gray.shape[:2]
        image_area = height * width
        min_area = settings.min_food_region_area_fraction * image_area

        blurred = cv2.GaussianBlur(gray, (5, 5), 0)
        edges = cv2.Canny(blurred, 40, 120)
        edges = cv2.dilate(edges, np.ones((5, 5), np.uint8), iterations=2)

        contours, _ = cv2.findContours(edges, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        candidates = [c for c in contours if cv2.contourArea(c) >= min_area]

        if candidates:
            largest = max(candidates, key=cv2.contourArea)
            x, y, w, h = cv2.boundingRect(largest)
            area_fraction = cv2.contourArea(largest) / image_area
            confidence = min(CONTOUR_MATCH_MAX_CONFIDENCE, 0.5 + area_fraction)
            return DetectionResult(found=True, bbox=(x, y, w, h), confidence=confidence, backend=self.backend)

        # No strong-edged contour (common for smooth dishes like curries/soups):
        # fall back to a center-weighted crop rather than rejecting the photo.
        crop_w = int(width * CENTER_CROP_FALLBACK_FRACTION)
        crop_h = int(height * CENTER_CROP_FALLBACK_FRACTION)
        x = (width - crop_w) // 2
        y = (height - crop_h) // 2
        return DetectionResult(
            found=True, bbox=(x, y, crop_w, crop_h), confidence=CENTER_CROP_CONFIDENCE, backend=f"{self.backend}-center-fallback"
        )


def crop_to_bbox(image: np.ndarray, bbox: tuple[int, int, int, int], padding_ratio: float = 0.05) -> np.ndarray:
    x, y, w, h = bbox
    height, width = image.shape[:2]

    pad_x, pad_y = int(w * padding_ratio), int(h * padding_ratio)
    x0 = max(0, x - pad_x)
    y0 = max(0, y - pad_y)
    x1 = min(width, x + w + pad_x)
    y1 = min(height, y + h + pad_y)

    return image[y0:y1, x0:x1]
