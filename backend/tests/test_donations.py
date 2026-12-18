import io

from fastapi.testclient import TestClient

from app.fresh.schemas import FreshnessLabel
from tests.conftest import unique_email
from tests.test_auth import donor_payload, ngo_payload


def register(client: TestClient, payload: dict) -> str:
    response = client.post("/api/v1/auth/register", json=payload)
    assert response.status_code == 201
    return response.json()["access_token"]


def fake_image() -> tuple[str, io.BytesIO, str]:
    return "food.jpg", io.BytesIO(b"fake-image-bytes"), "image/jpeg"


def create_donation(client: TestClient, token: str, mock_ai_prediction, label=FreshnessLabel.FRESH, safe_hours=6.0):
    filename, fileobj, content_type = fake_image()
    with mock_ai_prediction(label=label, safe_hours=safe_hours):
        response = client.post(
            "/api/v1/donations",
            headers={"Authorization": f"Bearer {token}"},
            files={"image": (filename, fileobj, content_type)},
            data={"food_name": "Vegetable Biryani", "description": "Fresh batch", "quantity_servings": "10"},
        )
    return response


def test_create_donation_success(client: TestClient, mock_ai_prediction) -> None:
    donor_token = register(client, donor_payload())
    ngo_token = register(client, ngo_payload())

    response = create_donation(client, donor_token, mock_ai_prediction)
    assert response.status_code == 201
    body = response.json()
    assert body["status"] == "pending"
    assert body["freshness_label"] == "fresh"
    assert body["matched_ngo_count"] >= 1

    assert ngo_token  # NGO registered so it participates in matching


def test_create_donation_rejects_when_not_food(client: TestClient, mock_ai_prediction) -> None:
    donor_token = register(client, donor_payload())
    from app.fresh.ai_client import FreshnessPrediction

    filename, fileobj, content_type = fake_image()
    from unittest.mock import AsyncMock, patch

    with patch(
        "app.fresh.services.AIClient.predict_freshness",
        new=AsyncMock(
            return_value=FreshnessPrediction(
                freshness_label=FreshnessLabel.FRESH,
                freshness_score=0,
                confidence_score=0,
                estimated_safe_hours=0,
                detected_food=False,
            )
        ),
    ):
        response = client.post(
            "/api/v1/donations",
            headers={"Authorization": f"Bearer {donor_token}"},
            files={"image": (filename, fileobj, content_type)},
            data={"food_name": "Unclear photo", "quantity_servings": "1"},
        )
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "NO_FOOD_DETECTED"


def test_not_recommended_donation_is_auto_rejected(client: TestClient, mock_ai_prediction) -> None:
    donor_token = register(client, donor_payload())
    response = create_donation(client, donor_token, mock_ai_prediction, label=FreshnessLabel.NOT_RECOMMENDED, safe_hours=0)
    assert response.status_code == 201
    assert response.json()["status"] == "rejected"
    assert response.json()["matched_ngo_count"] == 0


def test_ngo_can_claim_pending_donation(client: TestClient, mock_ai_prediction) -> None:
    donor_token = register(client, donor_payload())
    ngo_token = register(client, ngo_payload())

    donation_id = create_donation(client, donor_token, mock_ai_prediction).json()["id"]

    claim_response = client.post(
        f"/api/v1/donations/{donation_id}/claim",
        headers={"Authorization": f"Bearer {ngo_token}"},
        json={"requested_servings": 10},
    )
    assert claim_response.status_code == 200
    assert claim_response.json()["status"] == "matched"


def test_multiple_ngos_can_claim_the_same_donation(client: TestClient, mock_ai_prediction) -> None:
    donor_token = register(client, donor_payload())
    ngo_token_1 = register(client, ngo_payload())
    ngo_token_2 = register(client, ngo_payload(email=unique_email("ngo2")))

    donation_id = create_donation(client, donor_token, mock_ai_prediction).json()["id"]

    first_claim = client.post(
        f"/api/v1/donations/{donation_id}/claim",
        headers={"Authorization": f"Bearer {ngo_token_1}"},
        json={"requested_servings": 10},
    )
    assert first_claim.status_code == 200
    assert first_claim.json()["status"] == "matched"
    assert first_claim.json()["ngo_id"] is None  # not assigned yet, just a candidate

    second_claim = client.post(
        f"/api/v1/donations/{donation_id}/claim",
        headers={"Authorization": f"Bearer {ngo_token_2}"},
        json={"requested_servings": 10},
    )
    assert second_claim.status_code == 200
    assert second_claim.json()["status"] == "matched"

    claims = client.get(
        f"/api/v1/donations/{donation_id}/claims", headers={"Authorization": f"Bearer {donor_token}"}
    )
    assert claims.status_code == 200
    assert len(claims.json()) == 2


def test_claim_records_requested_servings(client: TestClient, mock_ai_prediction) -> None:
    donor_token = register(client, donor_payload())
    ngo_token = register(client, ngo_payload())

    donation_id = create_donation(client, donor_token, mock_ai_prediction).json()["id"]  # 10 servings total
    claim_response = client.post(
        f"/api/v1/donations/{donation_id}/claim",
        headers={"Authorization": f"Bearer {ngo_token}"},
        json={"requested_servings": 4},
    )
    assert claim_response.status_code == 200

    claims = client.get(
        f"/api/v1/donations/{donation_id}/claims", headers={"Authorization": f"Bearer {donor_token}"}
    ).json()
    assert len(claims) == 1
    assert claims[0]["requested_servings"] == 4


def test_cannot_request_more_servings_than_available(client: TestClient, mock_ai_prediction) -> None:
    donor_token = register(client, donor_payload())
    ngo_token = register(client, ngo_payload())

    donation_id = create_donation(client, donor_token, mock_ai_prediction).json()["id"]  # 10 servings total
    response = client.post(
        f"/api/v1/donations/{donation_id}/claim",
        headers={"Authorization": f"Bearer {ngo_token}"},
        json={"requested_servings": 11},
    )
    assert response.status_code == 400
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"


def test_ngo_cannot_claim_same_donation_twice(client: TestClient, mock_ai_prediction) -> None:
    donor_token = register(client, donor_payload())
    ngo_token = register(client, ngo_payload())

    donation_id = create_donation(client, donor_token, mock_ai_prediction).json()["id"]
    client.post(
        f"/api/v1/donations/{donation_id}/claim",
        headers={"Authorization": f"Bearer {ngo_token}"},
        json={"requested_servings": 10},
    )

    second_attempt = client.post(
        f"/api/v1/donations/{donation_id}/claim",
        headers={"Authorization": f"Bearer {ngo_token}"},
        json={"requested_servings": 10},
    )
    assert second_attempt.status_code == 409
    assert second_attempt.json()["error"]["code"] == "ALREADY_CLAIMED_BY_YOU"


def test_cannot_claim_donation_already_assigned_to_an_ngo(client: TestClient, mock_ai_prediction) -> None:
    donor_token = register(client, donor_payload())
    ngo_token_1 = register(client, ngo_payload())
    ngo_token_2 = register(client, ngo_payload(email=unique_email("ngo2")))

    donation_id = create_donation(client, donor_token, mock_ai_prediction).json()["id"]
    client.post(
        f"/api/v1/donations/{donation_id}/claim",
        headers={"Authorization": f"Bearer {ngo_token_1}"},
        json={"requested_servings": 10},
    )
    claims = client.get(
        f"/api/v1/donations/{donation_id}/claims", headers={"Authorization": f"Bearer {donor_token}"}
    ).json()
    ngo1_id = claims[0]["ngo_id"]
    client.post(
        f"/api/v1/donations/{donation_id}/claims/{ngo1_id}/approve",
        headers={"Authorization": f"Bearer {donor_token}"},
        json={"accepted_servings": 10},
    )

    late_claim = client.post(
        f"/api/v1/donations/{donation_id}/claim",
        headers={"Authorization": f"Bearer {ngo_token_2}"},
        json={"requested_servings": 10},
    )
    assert late_claim.status_code == 409
    assert late_claim.json()["error"]["code"] == "DONATION_ALREADY_CLAIMED"


def get_claim_ngo_id(client: TestClient, donation_id: str, donor_token: str, index: int = 0) -> str:
    claims = client.get(
        f"/api/v1/donations/{donation_id}/claims", headers={"Authorization": f"Bearer {donor_token}"}
    ).json()
    return claims[index]["ngo_id"]


def test_status_transition_lifecycle(client: TestClient, mock_ai_prediction) -> None:
    donor_token = register(client, donor_payload())
    ngo_token = register(client, ngo_payload())

    donation_id = create_donation(client, donor_token, mock_ai_prediction).json()["id"]
    client.post(
        f"/api/v1/donations/{donation_id}/claim",
        headers={"Authorization": f"Bearer {ngo_token}"},
        json={"requested_servings": 10},
    )
    ngo_id = get_claim_ngo_id(client, donation_id, donor_token)

    approved = client.post(
        f"/api/v1/donations/{donation_id}/claims/{ngo_id}/approve",
        headers={"Authorization": f"Bearer {donor_token}"},
        json={"accepted_servings": 10},
    )
    assert approved.status_code == 200
    assert approved.json()["accepted"]["status"] == "accepted"
    assert approved.json()["accepted"]["accepted_at"] is not None
    assert approved.json()["remainder"] is None

    picked_up = client.patch(
        f"/api/v1/donations/{donation_id}/status",
        headers={"Authorization": f"Bearer {ngo_token}"},
        json={"status": "picked_up"},
    )
    assert picked_up.status_code == 200
    assert picked_up.json()["picked_up_at"] is not None

    completed = client.patch(
        f"/api/v1/donations/{donation_id}/status",
        headers={"Authorization": f"Bearer {ngo_token}"},
        json={"status": "completed"},
    )
    assert completed.status_code == 200
    assert completed.json()["status"] == "completed"


def test_invalid_status_transition_rejected(client: TestClient, mock_ai_prediction) -> None:
    donor_token = register(client, donor_payload())
    ngo_token = register(client, ngo_payload())

    donation_id = create_donation(client, donor_token, mock_ai_prediction).json()["id"]
    client.post(
        f"/api/v1/donations/{donation_id}/claim",
        headers={"Authorization": f"Bearer {ngo_token}"},
        json={"requested_servings": 10},
    )
    ngo_id = get_claim_ngo_id(client, donation_id, donor_token)
    client.post(
        f"/api/v1/donations/{donation_id}/claims/{ngo_id}/approve",
        headers={"Authorization": f"Bearer {donor_token}"},
        json={"accepted_servings": 10},
    )

    response = client.patch(
        f"/api/v1/donations/{donation_id}/status",
        headers={"Authorization": f"Bearer {ngo_token}"},
        json={"status": "completed"},
    )
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "INVALID_STATE_TRANSITION"


def test_unapproved_candidate_ngo_cannot_advance_status(client: TestClient, mock_ai_prediction) -> None:
    donor_token = register(client, donor_payload())
    ngo_token = register(client, ngo_payload())

    donation_id = create_donation(client, donor_token, mock_ai_prediction).json()["id"]
    client.post(
        f"/api/v1/donations/{donation_id}/claim",
        headers={"Authorization": f"Bearer {ngo_token}"},
        json={"requested_servings": 10},
    )

    # this NGO has only claimed (candidate), not been approved — not yet the assigned NGO
    response = client.patch(
        f"/api/v1/donations/{donation_id}/status",
        headers={"Authorization": f"Bearer {ngo_token}"},
        json={"status": "picked_up"},
    )
    assert response.status_code == 403


def test_donor_can_approve_one_of_multiple_candidates(client: TestClient, mock_ai_prediction) -> None:
    donor_token = register(client, donor_payload())
    ngo_token_1 = register(client, ngo_payload())
    ngo_token_2 = register(client, ngo_payload(email=unique_email("ngo2")))

    donation_id = create_donation(client, donor_token, mock_ai_prediction).json()["id"]
    client.post(
        f"/api/v1/donations/{donation_id}/claim",
        headers={"Authorization": f"Bearer {ngo_token_1}"},
        json={"requested_servings": 10},
    )
    client.post(
        f"/api/v1/donations/{donation_id}/claim",
        headers={"Authorization": f"Bearer {ngo_token_2}"},
        json={"requested_servings": 10},
    )

    claims = client.get(
        f"/api/v1/donations/{donation_id}/claims", headers={"Authorization": f"Bearer {donor_token}"}
    ).json()
    assert len(claims) == 2
    chosen_ngo_id = claims[1]["ngo_id"]

    response = client.post(
        f"/api/v1/donations/{donation_id}/claims/{chosen_ngo_id}/approve",
        headers={"Authorization": f"Bearer {donor_token}"},
        json={"accepted_servings": 10},
    )
    assert response.status_code == 200
    assert response.json()["accepted"]["status"] == "accepted"
    assert response.json()["accepted"]["accepted_at"] is not None
    assert response.json()["accepted"]["ngo_id"] == chosen_ngo_id
    assert response.json()["remainder"] is None

    # approving resolves all candidates — nothing left to decide on
    remaining_claims = client.get(
        f"/api/v1/donations/{donation_id}/claims", headers={"Authorization": f"Bearer {donor_token}"}
    ).json()
    assert remaining_claims == []


def test_only_owning_donor_can_approve_match(client: TestClient, mock_ai_prediction) -> None:
    donor_token = register(client, donor_payload())
    other_donor_token = register(client, donor_payload(email=unique_email("otherdonor")))
    ngo_token = register(client, ngo_payload())

    donation_id = create_donation(client, donor_token, mock_ai_prediction).json()["id"]
    client.post(
        f"/api/v1/donations/{donation_id}/claim",
        headers={"Authorization": f"Bearer {ngo_token}"},
        json={"requested_servings": 10},
    )
    ngo_id = get_claim_ngo_id(client, donation_id, donor_token)

    response = client.post(
        f"/api/v1/donations/{donation_id}/claims/{ngo_id}/approve",
        headers={"Authorization": f"Bearer {other_donor_token}"},
        json={"accepted_servings": 10},
    )
    assert response.status_code == 403


def test_only_owning_donor_can_view_claims(client: TestClient, mock_ai_prediction) -> None:
    donor_token = register(client, donor_payload())
    other_donor_token = register(client, donor_payload(email=unique_email("otherdonor")))
    ngo_token = register(client, ngo_payload())

    donation_id = create_donation(client, donor_token, mock_ai_prediction).json()["id"]
    client.post(
        f"/api/v1/donations/{donation_id}/claim",
        headers={"Authorization": f"Bearer {ngo_token}"},
        json={"requested_servings": 10},
    )

    response = client.get(
        f"/api/v1/donations/{donation_id}/claims", headers={"Authorization": f"Bearer {other_donor_token}"}
    )
    assert response.status_code == 403


def test_donor_can_reject_one_candidate_while_others_remain(client: TestClient, mock_ai_prediction) -> None:
    donor_token = register(client, donor_payload())
    ngo_token_1 = register(client, ngo_payload())
    ngo_token_2 = register(client, ngo_payload(email=unique_email("ngo2")))

    donation_id = create_donation(client, donor_token, mock_ai_prediction).json()["id"]
    client.post(
        f"/api/v1/donations/{donation_id}/claim",
        headers={"Authorization": f"Bearer {ngo_token_1}"},
        json={"requested_servings": 10},
    )
    client.post(
        f"/api/v1/donations/{donation_id}/claim",
        headers={"Authorization": f"Bearer {ngo_token_2}"},
        json={"requested_servings": 10},
    )

    claims = client.get(
        f"/api/v1/donations/{donation_id}/claims", headers={"Authorization": f"Bearer {donor_token}"}
    ).json()
    rejected_ngo_id = claims[0]["ngo_id"]
    kept_ngo_id = claims[1]["ngo_id"]

    reject_response = client.post(
        f"/api/v1/donations/{donation_id}/claims/{rejected_ngo_id}/reject",
        headers={"Authorization": f"Bearer {donor_token}"},
    )
    assert reject_response.status_code == 200
    assert reject_response.json()["status"] == "matched"  # still open — one candidate left

    remaining_claims = client.get(
        f"/api/v1/donations/{donation_id}/claims", headers={"Authorization": f"Bearer {donor_token}"}
    ).json()
    assert [c["ngo_id"] for c in remaining_claims] == [kept_ngo_id]


def test_rejecting_last_candidate_reopens_donation_as_pending(client: TestClient, mock_ai_prediction) -> None:
    donor_token = register(client, donor_payload())
    ngo_token_1 = register(client, ngo_payload())
    ngo_token_2 = register(client, ngo_payload(email=unique_email("ngo2")))

    donation_id = create_donation(client, donor_token, mock_ai_prediction).json()["id"]
    client.post(
        f"/api/v1/donations/{donation_id}/claim",
        headers={"Authorization": f"Bearer {ngo_token_1}"},
        json={"requested_servings": 10},
    )
    ngo_id = get_claim_ngo_id(client, donation_id, donor_token)

    reject_response = client.post(
        f"/api/v1/donations/{donation_id}/claims/{ngo_id}/reject", headers={"Authorization": f"Bearer {donor_token}"}
    )
    assert reject_response.status_code == 200
    assert reject_response.json()["status"] == "pending"
    assert reject_response.json()["ngo_id"] is None

    reclaim_response = client.post(
        f"/api/v1/donations/{donation_id}/claim",
        headers={"Authorization": f"Bearer {ngo_token_2}"},
        json={"requested_servings": 10},
    )
    assert reclaim_response.status_code == 200
    assert reclaim_response.json()["status"] == "matched"


def test_cannot_approve_donation_that_is_not_matched(client: TestClient, mock_ai_prediction) -> None:
    donor_token = register(client, donor_payload())
    ngo_token = register(client, ngo_payload())

    donation_id = create_donation(client, donor_token, mock_ai_prediction).json()["id"]
    me_response = client.get("/api/v1/users/me", headers={"Authorization": f"Bearer {ngo_token}"})
    ngo_id = me_response.json()["id"]

    # donation is still PENDING — nobody has claimed it yet
    response = client.post(
        f"/api/v1/donations/{donation_id}/claims/{ngo_id}/approve",
        headers={"Authorization": f"Bearer {donor_token}"},
        json={"accepted_servings": 10},
    )
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "INVALID_STATE_TRANSITION"


def test_approving_partial_servings_creates_remainder_donation(client: TestClient, mock_ai_prediction) -> None:
    donor_token = register(client, donor_payload())
    ngo_token = register(client, ngo_payload())

    donation_id = create_donation(client, donor_token, mock_ai_prediction).json()["id"]  # 10 servings total
    client.post(
        f"/api/v1/donations/{donation_id}/claim",
        headers={"Authorization": f"Bearer {ngo_token}"},
        json={"requested_servings": 10},
    )
    ngo_id = get_claim_ngo_id(client, donation_id, donor_token)

    response = client.post(
        f"/api/v1/donations/{donation_id}/claims/{ngo_id}/approve",
        headers={"Authorization": f"Bearer {donor_token}"},
        json={"accepted_servings": 6},
    )
    assert response.status_code == 200
    body = response.json()

    accepted = body["accepted"]
    assert accepted["id"] == donation_id
    assert accepted["quantity_servings"] == 6
    assert accepted["status"] == "accepted"
    assert accepted["ngo_id"] == ngo_id

    remainder = body["remainder"]
    assert remainder is not None
    assert remainder["id"] != donation_id
    assert remainder["quantity_servings"] == 4
    assert remainder["status"] == "pending"
    assert remainder["ngo_id"] is None
    assert remainder["donor_id"] == accepted["donor_id"]
    assert remainder["food_name"] == accepted["food_name"]

    # the remainder is a real, independent, claimable donation
    other_ngo_token = register(client, ngo_payload(email=unique_email("ngo2")))
    reclaim = client.post(
        f"/api/v1/donations/{remainder['id']}/claim",
        headers={"Authorization": f"Bearer {other_ngo_token}"},
        json={"requested_servings": 4},
    )
    assert reclaim.status_code == 200
    assert reclaim.json()["status"] == "matched"


def test_accepting_all_servings_does_not_create_remainder(client: TestClient, mock_ai_prediction) -> None:
    donor_token = register(client, donor_payload())
    ngo_token = register(client, ngo_payload())

    donation_id = create_donation(client, donor_token, mock_ai_prediction).json()["id"]
    client.post(
        f"/api/v1/donations/{donation_id}/claim",
        headers={"Authorization": f"Bearer {ngo_token}"},
        json={"requested_servings": 10},
    )
    ngo_id = get_claim_ngo_id(client, donation_id, donor_token)

    response = client.post(
        f"/api/v1/donations/{donation_id}/claims/{ngo_id}/approve",
        headers={"Authorization": f"Bearer {donor_token}"},
        json={"accepted_servings": 10},
    )
    assert response.status_code == 200
    assert response.json()["accepted"]["quantity_servings"] == 10
    assert response.json()["remainder"] is None


def test_cannot_accept_more_servings_than_available(client: TestClient, mock_ai_prediction) -> None:
    donor_token = register(client, donor_payload())
    ngo_token = register(client, ngo_payload())

    donation_id = create_donation(client, donor_token, mock_ai_prediction).json()["id"]  # 10 servings total
    client.post(
        f"/api/v1/donations/{donation_id}/claim",
        headers={"Authorization": f"Bearer {ngo_token}"},
        json={"requested_servings": 10},
    )
    ngo_id = get_claim_ngo_id(client, donation_id, donor_token)

    response = client.post(
        f"/api/v1/donations/{donation_id}/claims/{ngo_id}/approve",
        headers={"Authorization": f"Bearer {donor_token}"},
        json={"accepted_servings": 11},
    )
    assert response.status_code == 400
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"


def test_donor_can_cancel_pending_donation(client: TestClient, mock_ai_prediction) -> None:
    donor_token = register(client, donor_payload())
    donation_id = create_donation(client, donor_token, mock_ai_prediction).json()["id"]

    response = client.delete(
        f"/api/v1/donations/{donation_id}", headers={"Authorization": f"Bearer {donor_token}"}
    )
    assert response.status_code == 204

    get_response = client.get(
        f"/api/v1/donations/{donation_id}", headers={"Authorization": f"Bearer {donor_token}"}
    )
    assert get_response.status_code == 404
