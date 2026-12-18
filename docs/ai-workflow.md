# AI Workflow — Image-Based Freshness Detection

This is the core differentiator: freshness is **predicted from the photo of the cooked
food itself**, never from a user-entered or system-assumed expiry date.

## Pipeline

```mermaid
flowchart LR
    A[Uploaded image bytes] --> B[Preprocessing\nOpenCV: decode, resize, denoise]
    B --> C[Food Region Detector\nOpenCV contour localization]
    C --> D{Substantial region found?}
    D -->|no| E[Reject: NO_FOOD_DETECTED]
    D -->|yes| F[Crop + pad region]
    F --> G{Fine-tuned weights\npresent?}
    G -->|yes| H[EfficientNet-B0 classifier]
    G -->|no| I[Heuristic CV classifier]
    H --> J[freshness_label + freshness_score + confidence]
    I --> J
    J --> K[Remaining Safe Hours Estimator]
    K --> L[Response: label, score, confidence, safe_hours]
```

## AI service internal API

`POST /predict` (ai-service, port 8001) — `multipart/form-data`, field `image`.

Response:
```json
{
  "freshness_label": "fresh",
  "freshness_score": 87.4,
  "confidence_score": 0.72,
  "estimated_safe_hours": 4.9,
  "detected_food": true,
  "inference_backend": "opencv-contour+opencv-heuristic"
}
```

## Design decision: dual-backend, honest about what actually runs

This repo does not ship pretrained/fine-tuned weight files (no food-freshness-labeled
dataset was available to produce them). Rather than stub out the AI layer or fake
outputs, both stages are implemented with a real, deterministic **classical
computer-vision path that runs out of the box**, plus a **deep-learning path that
activates automatically** the moment fine-tuned weights are dropped into
`ai-service/models/` — no code changes required. `inference_backend` in every response
tells the caller which path actually produced that prediction, so this is never silently
misrepresented as more sophisticated than it is.

## Stages

1. **Preprocessing** (`app/preprocessing.py`) — decode with OpenCV, resize to
   `MAX_IMAGE_DIM` on the long edge, denoise (`fastNlMeansDenoisingColored`).

2. **Detection** (`app/detector.py`, class `FoodDetector`) — classical contour analysis:
   grayscale → Canny edges → dilation → largest contour above
   `MIN_FOOD_REGION_AREA_FRACTION` of the frame is treated as the food region and cropped
   for classification. If no sufficiently large contour is found (common for smooth,
   low-edge dishes like curries or soups) it falls back to a center-weighted crop rather
   than false-negatively rejecting a valid photo. It only reports `detected_food: false`
   for near-blank frames (grayscale std below a small threshold) — this is a real, always
   -available localizer, but it is explicitly *not* open-set food/non-food semantic
   classification (it answers "is there a substantial subject here and where," not "is
   this specifically food"). A YOLO model fine-tuned on a `food` class is the documented
   upgrade path if stronger open-set rejection is needed — `FoodDetector` is written
   behind a small interface (`detect() -> DetectionResult`) specifically so that swap is
   contained to one file.

3. **Classification** (`app/classifier.py`) — two interchangeable backends behind the
   same `classify(image) -> ClassificationResult` shape:
   - **`HeuristicFreshnessScorer`** (default, always available): combines four real
     image-analysis signals — HSV saturation (vibrancy), brightness (over/under-exposure
     penalty), a mold/discoloration HSV-range pixel fraction (strongest negative signal),
     and Laplacian-variance texture (crispness vs. mushy homogeneity, weighted lightly).
     Weighted sum → 0–100 `freshness_score` → thresholded into the 4-class label.
   - **`EfficientNetFreshnessClassifier`** (activates automatically once
     `MODEL_WEIGHTS_PATH` points to real fine-tuned weights): EfficientNet-B0 backbone,
     4-class softmax head, standard ImageNet-normalized inference. Without fine-tuned
     weights present it still constructs correctly (ImageNet-pretrained backbone) but
     reports itself unusable via `is_usable()`, so `InferenceEngine` falls back to the
     heuristic backend rather than serving predictions from an untrained head.

4. **Confidence** — for the deep-model backend, the softmax max-probability. For the
   heuristic backend, a value in `[0.55, 0.85]` that grows with the score's distance from
   the nearest label-boundary (i.e. unambiguous scores are reported more confidently than
   borderline ones) — intentionally capped below what a trained classifier could claim.
   The backend does not gate behavior on confidence in the MVP but surfaces it to donors
   and NGOs so they can weigh it alongside their own judgment.

5. **Remaining safe hours** (`app/utils.py`) — a lightweight regression, not a second
   model: a base window per label (`fresh`: 8h, `moderately_fresh`: 4h, `consume_soon`:
   1.5h, `not_recommended`: 0h) scaled by both `freshness_score` and `confidence_score`:

   ```
   estimated_safe_hours = base_hours[label] * (0.5 + 0.5 * freshness_score / 100) * confidence_score
   ```

   Monotonic in both inputs, deliberately simple/explainable rather than opaque —
   appropriate given no real-world spoilage-time-labeled dataset exists for this MVP.

## Backend integration

`app/fresh/ai_client.py` in the backend calls `POST {AI_SERVICE_URL}/predict` via
`httpx.AsyncClient` with an `AI_SERVICE_TIMEOUT_SECONDS` timeout, forwarding the
multipart image received on `POST /api/v1/donations`. On `detected_food: false` the
backend raises `422 NO_FOOD_DETECTED` before any `fresh_donations` row is saved. On
`freshness_label == "not_recommended"` the backend still creates the row (for the
donor's own history) but sets `status="rejected"` immediately and does not run NGO
matching - see [[ngo-matching-algorithm]].

## Model artifacts and fine-tuning path

`ai-service/models/` is empty by default (only `.gitkeep`) — the service runs entirely on
the heuristic backend out of the box, which is a genuine working implementation, not a
placeholder. `ai-service/training/dataset.py` + `train.py` are a complete, runnable
fine-tuning pipeline (`python -m training.train --dataset-root <path>`) for when a
freshness-labeled image dataset becomes available (folders named `fresh/`,
`moderately_fresh/`, `consume_soon/`, `not_recommended/`); it writes weights to
`models/freshness_efficientnet.pt`, and the service picks them up automatically on next
restart.
