from fastapi.testclient import TestClient

from tests.conftest import unique_email


def donor_payload(email: str | None = None) -> dict:
    return {
        "role": "donor",
        "email": email or unique_email("donor"),
        "password": "supersecret123",
        "full_name": "Dana Donor",
        "phone": "+919876500000",
        "organization_name": "Dana's Kitchen",
        "address_line": "1 Test Street, Bengaluru",
        "latitude": 12.9716,
        "longitude": 77.5946,
    }


def ngo_payload(email: str | None = None) -> dict:
    return {
        "role": "ngo",
        "email": email or unique_email("ngo"),
        "password": "supersecret123",
        "full_name": "Nora NGO",
        "phone": "+919876511111",
        "organization_name": "Helping Hands Foundation",
        "registration_number": "NGO-2024-001",
        "address_line": "2 Test Street, Bengaluru",
        "latitude": 12.9800,
        "longitude": 77.6000,
        "service_radius_km": 15,
        "daily_capacity_kg": 60,
    }


def test_register_donor_success(client: TestClient) -> None:
    response = client.post("/api/v1/auth/register", json=donor_payload())
    assert response.status_code == 201
    body = response.json()
    assert body["user"]["role"] == "donor"
    assert "access_token" in body


def test_register_ngo_success(client: TestClient) -> None:
    response = client.post("/api/v1/auth/register", json=ngo_payload())
    assert response.status_code == 201
    body = response.json()
    assert body["user"]["role"] == "ngo"


def test_register_duplicate_email_conflicts(client: TestClient) -> None:
    payload = donor_payload()
    first = client.post("/api/v1/auth/register", json=payload)
    assert first.status_code == 201

    second = client.post("/api/v1/auth/register", json=payload)
    assert second.status_code == 409
    assert second.json()["error"]["code"] == "EMAIL_TAKEN"


def test_login_success(client: TestClient) -> None:
    payload = donor_payload()
    client.post("/api/v1/auth/register", json=payload)

    response = client.post("/api/v1/auth/login", json={"email": payload["email"], "password": payload["password"]})
    assert response.status_code == 200
    assert response.json()["user"]["email"] == payload["email"]


def test_login_invalid_password(client: TestClient) -> None:
    payload = donor_payload()
    client.post("/api/v1/auth/register", json=payload)

    response = client.post("/api/v1/auth/login", json={"email": payload["email"], "password": "wrong-password"})
    assert response.status_code == 401
    assert response.json()["error"]["code"] == "INVALID_CREDENTIALS"


def test_me_requires_authentication(client: TestClient) -> None:
    response = client.get("/api/v1/auth/me")
    assert response.status_code == 401


def test_me_returns_current_user(client: TestClient) -> None:
    payload = donor_payload()
    register_response = client.post("/api/v1/auth/register", json=payload)
    token = register_response.json()["access_token"]

    response = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert response.status_code == 200
    assert response.json()["email"] == payload["email"]
