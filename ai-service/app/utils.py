from app.schemas import FreshnessLabel

BASE_SAFE_HOURS: dict[FreshnessLabel, float] = {
    FreshnessLabel.FRESH: 8.0,
    FreshnessLabel.MODERATELY_FRESH: 4.0,
    FreshnessLabel.CONSUME_SOON: 1.5,
    FreshnessLabel.NOT_RECOMMENDED: 0.0,
}


def estimate_safe_hours(label: FreshnessLabel, freshness_score: float, confidence_score: float) -> float:
    """See docs/ai-workflow.md "Remaining safe hours" for the rationale.

    A simple, explainable regression (not a second model): a per-label base
    window scaled by both the freshness score and the classifier's
    confidence, so the estimate is monotonic in each and never exceeds the
    label's base window.
    """
    base_hours = BASE_SAFE_HOURS[label]
    scaled = base_hours * (0.5 + 0.5 * freshness_score / 100.0) * confidence_score
    return round(max(0.0, scaled), 2)
