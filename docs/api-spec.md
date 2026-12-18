# API Specification

Base URLs:

- Waste-Hunter store API: `http://<host>:8000` (routes below under "Store API")
- FreshShare photo flow API: `http://<host>:8000/api/v1`
- Uploaded images: `http://<host>:8000/uploads/<file>`

Interactive OpenAPI docs are served by FastAPI at `/docs` and `/redoc`. All protected
routes require `Authorization: Bearer <jwt>`. Content type is `application/json` unless
noted.

## FreshShare photo flow (`/api/v1`)

### Auth

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/auth/register` | none | Register as `donor` or `ngo`. Creates `users` row + role profile in one transaction. |
| POST | `/auth/login` | none | Email + password -> `{access_token, token_type, user}`. |
| GET | `/auth/me` | required | Current user summary. |

**POST /auth/register** body (role-discriminated):
```json
{
  "role": "ngo",
  "email": "ngo@example.org",
  "password": "min 8 chars, max 72",
  "full_name": "Jane Doe",
  "phone": "+919876543210",
  "organization_name": "Helping Hands Foundation",
  "registration_number": "NGO-2024-001",
  "address_line": "12 MG Road, Bengaluru",
  "latitude": 12.9716,
  "longitude": 77.5946,
  "service_radius_km": 10,
  "daily_capacity_kg": 50
}
```
For `role: "donor"`, send `organization_name` (optional) plus `address_line`, `latitude`
and `longitude`; NGO-only fields are rejected.

### Users

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/users/me` | required | Current user + `donor_profile` / `ngo_profile`. |
| PATCH | `/users/me` | required | Update name, phone, address/coordinates (plus service radius/capacity for NGOs). |

### Donations & claims

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/donations` | donor | Create donation. `multipart/form-data`: `food_name`, `description` (optional), `quantity_servings`, `image`. Runs AI prediction synchronously then NGO matching. |
| GET | `/donations` | required | Donors list their own donations; NGOs list nearby `pending`/`matched` donations within their service radius. Query: `status`, `page`, `page_size`. |
| GET | `/donations/{id}` | owner donor, assigned NGO, or browsing NGO for open donations | Donation detail with AI scores and lifecycle timestamps. |
| GET | `/donations/{id}/nearby-ngos` | donor (owner) | Ranked NGO matches for the donation (see [[ngo-matching-algorithm]]). |
| POST | `/donations/{id}/claim` | ngo | Claim an open donation with `{requested_servings}`. Multiple NGOs may claim; donation becomes `matched` on the first claim. 409 if not open / already claimed by same NGO. |
| GET | `/donations/{id}/claims` | donor (owner) | List claims (NGO org name, contact, registration, requested servings). |
| POST | `/donations/{id}/claims/{ngo_id}/approve` | donor (owner) | Body `{accepted_servings}`. Assigns `ngo_id`, status `accepted`, clears claims; if `accepted_servings` is less than the donation quantity, creates a new `pending` remainder donation. |
| POST | `/donations/{id}/claims/{ngo_id}/reject` | donor (owner) | Remove one claim; if no claims remain, donation returns to `pending` and `ngo_id` stays unset. |
| PATCH | `/donations/{id}/status` | assigned ngo | Advance `accepted -> picked_up -> completed`. Any other transition returns 422 `INVALID_STATE_TRANSITION`. |
| DELETE | `/donations/{id}` | donor (owner) | Cancel a `pending` or `matched` donation. |

**POST /donations response** (201):
```json
{
  "id": "b3b1e...-uuid",
  "status": "pending",
  "food_name": "Vegetable Biryani",
  "quantity_servings": 10,
  "image_url": "/uploads/....jpg",
  "freshness_label": "fresh",
  "freshness_score": 87.4,
  "confidence_score": 0.93,
  "estimated_safe_hours": 5.5,
  "matched_ngo_count": 4,
  "expires_at": "2026-07-23T18:30:00Z"
}
```
`freshness_label: "not_recommended"` creates the donation with `status: "rejected"` and
`matched_ngo_count: 0`. No food detected returns `422 NO_FOOD_DETECTED`.

### NGOs

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/ngos` | required | List verified NGOs. Optional query: `lat`, `lng`, `radius_km`. |
| GET | `/ngos/{ngo_id}` | required | Public verified NGO profile (`ngo_id` is the profile id). |
| GET | `/ngos/me/donations` | ngo | Donations assigned to this NGO (any status), paginated. |

### FreshShare error format

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable explanation.",
    "status_code": 422,
    "details": []
  }
}
```
Common codes: `EMAIL_TAKEN` (409), `INVALID_CREDENTIALS` (401), `MISSING_TOKEN` (401),
`INVALID_TOKEN` (401), `ROLE_FORBIDDEN` (403), `FORBIDDEN` (403), `NOT_FOUND` (404),
`VALIDATION_ERROR` (400/422), `UNSUPPORTED_IMAGE_TYPE` / `IMAGE_TOO_LARGE` (400),
`NO_FOOD_DETECTED` (422), `AI_SERVICE_ERROR` (502), `DONATION_ALREADY_CLAIMED` (409),
`ALREADY_CLAIMED_BY_YOU` (409), `INVALID_STATE_TRANSITION` (422).

## Store API (Waste-Hunter expiry flow)

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/auth/signup` | none | Create a store account (`name`, `store_name`, `address`, `email`, `password`, `latitude`, `longitude`) and return a token. |
| POST | `/auth/login` | none | Sign in any unified user account. |
| POST | `/auth/logout` | required | No-op (stateless JWT). |
| GET | `/auth/me` | required | Current unified user (`role`, profiles included). |
| GET | `/inventory` | required | List the store's batches. Query: `search`, `sort`, `direction`, `days_left`. |
| POST | `/inventory` | required | Add batch `{item_name, quantity, expiry_date}`; triggers the pipeline for the owner. |
| PUT | `/inventory/{id}` | required | Update an owned batch. |
| DELETE | `/inventory/{id}` | required | Delete an owned batch. |
| GET | `/foodbanks` | required | Seed NGO directory. |
| PUT | `/foodbanks/{id}` | required | Update a food bank's contact email. |
| GET | `/recommendations` (alias `/matching`) | required | Pending AI donation suggestions with urgency, distance, score and pickup summary. |
| POST | `/recommendations/approve` | required | Record owner selection review without sending. |
| POST | `/donation/send` | required | Send offers for selected inventory to food banks; creates simulated offer emails (idempotent per inventory/bank pair). |
| GET | `/emails` | required | Simulated inbox/outbox list. |
| GET | `/emails/{id}` | required | Email detail with line items and thread. |
| POST | `/emails/{id}/simulate-reply` | required | Record NGO reply quantities, allocate stock and update inventory/history. |
| GET | `/allocations` | required | Allocation rows with status and quantities. |
| GET | `/donation/status` | required | Counts of sent / allocated / exhausted requests. |
| GET | `/notifications` | required | Store notifications. |
| GET | `/dashboard` | required | Inventory count, near-expiry count, pending suggestions, emails sent, units at risk. |
| GET | `/health`, `HEAD /health` | none | Health check. |

Store API errors use FastAPI's standard `{"detail": "..."}` shape.
