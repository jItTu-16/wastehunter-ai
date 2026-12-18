from datetime import date, timedelta

from fastapi.testclient import TestClient

from tests.conftest import unique_email


def signup_store(client: TestClient) -> dict[str, str]:
    payload = {
        "name": "Demo Owner",
        "store_name": "Demo Mart",
        "address": "1 Rajpur Road, Dehradun",
        "email": unique_email("store"),
        "password": "demopass123",
        "latitude": 30.3165,
        "longitude": 78.0322,
    }
    response = client.post("/auth/signup", json=payload)
    assert response.status_code == 201
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def test_store_pipeline_and_simulated_inbox_flow(client: TestClient) -> None:
    headers = signup_store(client)

    me = client.get("/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["role"] == "store"

    response = client.post(
        "/inventory",
        headers=headers,
        json={
            "item_name": "Fresh Paneer",
            "quantity": 12,
            "expiry_date": (date.today() + timedelta(days=1)).isoformat(),
        },
    )
    assert response.status_code == 201
    notice = response.json()
    assert notice["item_name"] == "Fresh Paneer"

    recommendations = client.get("/recommendations", headers=headers)
    assert recommendations.status_code == 200
    assert len(recommendations.json()) >= 1
    rec = recommendations.json()[0]

    approve = client.post(
        "/recommendations/approve",
        headers=headers,
        json={"inventory_ids": [notice["id"]], "food_bank_ids": [rec["id"]]},
    )
    assert approve.status_code == 200

    emails = client.get("/emails", headers=headers)
    assert emails.status_code == 200
    assert len(emails.json()) >= 1

    dashboard = client.get("/dashboard", headers=headers)
    assert dashboard.status_code == 200
    assert dashboard.json()["inventory_count"] == 1
    assert dashboard.json()["near_expiry_count"] == 1

    notifications = client.get("/notifications", headers=headers)
    assert notifications.status_code == 200
    assert len(notifications.json()) >= 1


def test_store_can_send_donation_and_log_retry_does_not_duplicate(client: TestClient) -> None:
    headers = signup_store(client)
    item = client.post(
        "/inventory",
        headers=headers,
        json={
            "item_name": "Sandwiches",
            "quantity": 8,
            "expiry_date": (date.today() + timedelta(days=1)).isoformat(),
        },
    ).json()
    banks = client.get("/foodbanks", headers=headers).json()
    assert banks

    payload = {
        "inventory_ids": [item["id"]],
        "food_bank_ids": [banks[0]["id"]],
        "donation_quantities": {item["id"]: 5},
    }
    first = client.post("/donation/send", headers=headers, json=payload)
    assert first.status_code == 200
    assert first.json()["requests_sent"] == 1

    second = client.post("/donation/send", headers=headers, json=payload)
    assert second.status_code == 200
    assert second.json()["requests_sent"] == 0

    status = client.get("/donation/status", headers=headers)
    assert status.status_code == 200
    assert status.json()["sent"] == 1


def test_unified_user_can_use_both_auth_stacks(client: TestClient) -> None:
    payload = {
        "role": "donor",
        "email": unique_email("donor"),
        "password": "supersecret123",
        "full_name": "Dana Donor",
        "phone": "+919876500000",
        "organization_name": "Dana's Kitchen",
        "address_line": "1 Test Street, Bengaluru",
        "latitude": 12.9716,
        "longitude": 77.5946,
    }
    registered = client.post("/api/v1/auth/register", json=payload)
    assert registered.status_code == 201
    token = registered.json()["access_token"]

    profile = client.get("/api/v1/users/me", headers={"Authorization": f"Bearer {token}"})
    assert profile.status_code == 200
    assert profile.json()["role"] == "donor"
    assert profile.json()["donor_profile"]["organization_name"] == "Dana's Kitchen"

    # The same account also works with the legacy store login endpoint.
    legacy_login = client.post("/auth/login", json={"email": payload["email"], "password": payload["password"]})
    assert legacy_login.status_code == 200
    legacy_me = client.get("/auth/me", headers={"Authorization": f"Bearer {legacy_login.json()['access_token']}"})
    assert legacy_me.status_code == 200
    assert legacy_me.json()["email"] == payload["email"]
