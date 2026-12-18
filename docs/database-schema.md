# Database Schema

The unified backend uses SQLAlchemy 2 models in `backend/app/models.py`. SQLite is the
zero-config default (`waste_hunter.db`); PostgreSQL 16 is supported through
`DATABASE_URL` / `SUPABASE_DB_URL` (including docker-compose). All primary keys are
integers with auto-increment; `created_at` is set server-side. FreshShare's photo-donation
`id` exposed by the API is a separate UUID string column (`fresh_donations.uuid`).

## Shared identity

### users

| Column | Type | Notes |
|---|---|---|
| id | INTEGER PK | |
| email | VARCHAR(255) UNIQUE | login identifier |
| password_hash | VARCHAR(255) | bcrypt hash |
| name | VARCHAR(120) | full name / owner name |
| store_name | VARCHAR(160) NULL | store display name or organization name |
| address | VARCHAR(300) NULL | store/donor/NGO address text |
| latitude / longitude | FLOAT NULL | store location or profile location snapshot |
| role | VARCHAR(20) DEFAULT 'store' | `store`, `donor` or `ngo` |
| phone | VARCHAR(20) NULL | donor/NGO contact phone |
| is_active | BOOLEAN DEFAULT true | deactivated accounts cannot authenticate |
| created_at | DATETIME | |

Existing databases are upgraded on startup with `ALTER TABLE` statements in
`ensure_legacy_schema()` for newer columns (`role`, `phone`, `is_active`, etc.).

## Waste-Hunter (expiry-driven) tables

| Table | Purpose / key columns |
|---|---|
| `inventory` | `owner_id` FK users, `item_name`, `quantity`, `expiry_date`, `latitude`, `longitude`, `active` |
| `food_banks` | Seeded NGO directory: `name`, `email`, `latitude`, `longitude`, `capacity` |
| `donation_recommendations` | `inventory_id`, `food_bank_id`, `distance_km`, `score`, `status` |
| `pickup_schedules` | One-to-one with recommendation: `scheduled_for`, `summary` |
| `donation_requests` | `inventory_id`, `food_bank_id`, `owner_id`, `distance_km`, `offered_quantity`, `status` |
| `donation_allocations` | `donation_request_id` unique, item snapshot fields, `requested_quantity`, `allocated_quantity`, `remaining_quantity`, `status` |
| `food_bank_responses` | Simulated reply record for a request: `requested_quantity`, `status` |
| `notifications` | `owner_id`, `inventory_id`, `kind`, `message`, `read` |
| `donation_history` | Completed allocation history snapshot |
| `email_logs` | Simulated inbox/outbox: thread metadata, `direction`, sender/recipient fields, `subject`, `body`, `status`, `recommendation_id` |
| `email_items` | Line items attached to an `email_logs` row |
| `agent_runs` | Pipeline run audit: `owner_id`, `status`, `summary` |

## FreshShare (photo-driven) tables

### donor_profiles

| Column | Type | Notes |
|---|---|---|
| id | INTEGER PK | |
| user_id | INTEGER FK users.id UNIQUE | ON DELETE CASCADE |
| organization_name | VARCHAR(255) NULL | optional for individuals |
| address_line | VARCHAR(500) | |
| latitude / longitude | FLOAT | pickup location |
| created_at | DATETIME | |

### ngo_profiles

| Column | Type | Notes |
|---|---|---|
| id | INTEGER PK | |
| user_id | INTEGER FK users.id UNIQUE | ON DELETE CASCADE |
| organization_name | VARCHAR(255) | |
| registration_number | VARCHAR(100) | |
| address_line | VARCHAR(500) | |
| latitude / longitude | FLOAT | indexed service location |
| service_radius_km | FLOAT DEFAULT 10 | pickup radius |
| daily_capacity_kg | FLOAT DEFAULT 50 | capacity approximation |
| is_verified | BOOLEAN DEFAULT true | self-verified on registration in MVP |
| created_at | DATETIME | |

### fresh_donations

| Column | Type | Notes |
|---|---|---|
| id | INTEGER PK | internal FK target for claims |
| uuid | VARCHAR(36) UNIQUE | external donation id used by `/api/v1/donations/{id}` |
| donor_id / ngo_id | INTEGER FK users.id | `ngo_id` is set when a claim is approved |
| food_name | VARCHAR(255) | |
| description | TEXT NULL | |
| quantity_servings | INTEGER | total available servings |
| image_url | VARCHAR(1000) | `/uploads/<file>` |
| latitude / longitude | FLOAT | donor location snapshot |
| freshness_label | VARCHAR(30) | `fresh`, `moderately_fresh`, `consume_soon`, `not_recommended` |
| freshness_score | FLOAT | 0-100 |
| confidence_score | FLOAT | 0-1 |
| estimated_safe_hours | FLOAT | predicted remaining window |
| status | VARCHAR(20) | `pending`, `matched`, `accepted`, `picked_up`, `completed`, `expired`, `rejected` |
| matched_at / accepted_at / picked_up_at / completed_at | DATETIME NULL | lifecycle timestamps |
| expires_at | DATETIME | created time + estimated safe hours |
| created_at | DATETIME | |

### fresh_donation_claims

| Column | Type | Notes |
|---|---|---|
| id | INTEGER PK | |
| donation_id | INTEGER FK fresh_donations.id | ON DELETE CASCADE |
| ngo_id | INTEGER FK users.id | claiming NGO user |
| requested_servings | INTEGER | validated against available servings |
| created_at | DATETIME | |
| — | UNIQUE(donation_id, ngo_id) | one claim per NGO per donation |

## Notes

- FreshShare enums are persisted as strings so SQLite and PostgreSQL share one schema.
- `not_recommended` donations are created with `status='rejected'` and never matched.
- Approving a partial quantity splits `fresh_donations`: the accepted row keeps the
  approved quantity and a new `pending` row carries the remainder.
- SQLite drops timezone offsets; API serialization re-attaches UTC to FreshShare
  donation/claim timestamps.
