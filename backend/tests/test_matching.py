import pytest

from app.fresh.matching import MatchingService, haversine_km
from tests.test_auth import donor_payload, ngo_payload


def test_haversine_zero_distance_for_identical_points() -> None:
    assert haversine_km(12.9716, 77.5946, 12.9716, 77.5946) == pytest.approx(0.0, abs=1e-6)


def test_haversine_known_distance_bengaluru_to_chennai() -> None:
    # Bengaluru (12.9716, 77.5946) to Chennai (13.0827, 80.2707) is ~290km great-circle.
    distance = haversine_km(12.9716, 77.5946, 13.0827, 80.2707)
    assert 280 <= distance <= 300


def test_find_matches_excludes_ngo_outside_service_radius(client, db_session, mock_ai_prediction) -> None:
    donor_token = _register(client, donor_payload())
    # NGO ~290km away with a small service radius should not match a donation in Bengaluru.
    far_ngo = ngo_payload()
    far_ngo["latitude"] = 13.0827
    far_ngo["longitude"] = 80.2707
    far_ngo["service_radius_km"] = 5
    _register(client, far_ngo)

    matching = MatchingService(db_session)
    matches = matching.find_matches(latitude=12.9716, longitude=77.5946, estimated_safe_hours=6.0)
    assert matches == []


def test_find_matches_includes_ngo_within_radius(client, db_session, mock_ai_prediction) -> None:
    _register(client, donor_payload())
    near_ngo = ngo_payload()
    near_ngo["latitude"] = 12.98
    near_ngo["longitude"] = 77.60
    near_ngo["service_radius_km"] = 20
    _register(client, near_ngo)

    matching = MatchingService(db_session)
    matches = matching.find_matches(latitude=12.9716, longitude=77.5946, estimated_safe_hours=6.0)
    assert len(matches) == 1
    assert matches[0].distance_km < 20


def test_matches_ranked_by_score_descending(client, db_session) -> None:
    closer = ngo_payload()
    closer["latitude"] = 12.975
    closer["longitude"] = 77.60
    closer["service_radius_km"] = 30
    _register(client, closer)

    farther = ngo_payload()
    farther["latitude"] = 13.05
    farther["longitude"] = 77.70
    farther["service_radius_km"] = 30
    _register(client, farther)

    matching = MatchingService(db_session)
    matches = matching.find_matches(latitude=12.9716, longitude=77.5946, estimated_safe_hours=6.0)
    assert len(matches) == 2
    assert matches[0].match_score >= matches[1].match_score
    assert matches[0].distance_km <= matches[1].distance_km


def _register(client, payload: dict) -> str:
    response = client.post("/api/v1/auth/register", json=payload)
    assert response.status_code == 201
    return response.json()["access_token"]
