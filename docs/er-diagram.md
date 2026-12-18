# ER Diagram

The unified schema (`backend/app/models.py`) shares one `users` table across both flows.
Waste-Hunter store tables and FreshShare photo-donation tables coexist in the same
database (SQLite or PostgreSQL).

```mermaid
erDiagram
    USERS ||--o| DONOR_PROFILES : "donor profile"
    USERS ||--o| NGO_PROFILES : "ngo profile"
    USERS ||--o{ INVENTORY : "owns"
    USERS ||--o{ FRESH_DONATIONS : "donates (donor_id)"
    USERS ||--o{ FRESH_DONATIONS : "assigned NGO (ngo_id)"
    USERS ||--o{ FRESH_DONATION_CLAIMS : "claims (ngo_id)"
    FRESH_DONATIONS ||--o{ FRESH_DONATION_CLAIMS : "receives"

    INVENTORY ||--o{ DONATION_RECOMMENDATIONS : "triggers"
    FOOD_BANKS ||--o{ DONATION_RECOMMENDATIONS : "suggested to"
    DONATION_RECOMMENDATIONS ||--o| PICKUP_SCHEDULES : "has"
    DONATION_REQUESTS ||--o| DONATION_ALLOCATIONS : "fulfilled by"
    INVENTORY ||--o{ DONATION_REQUESTS : "offered in"
    FOOD_BANKS ||--o{ DONATION_REQUESTS : "receives"
    INVENTORY ||--o| DONATION_HISTORY : "archived as"

    USERS {
        int id PK
        varchar email UK
        varchar password_hash
        varchar name
        varchar store_name
        varchar address
        float latitude
        float longitude
        varchar role "store | donor | ngo"
        varchar phone
        boolean is_active
        datetime created_at
    }

    DONOR_PROFILES {
        int id PK
        int user_id FK
        varchar organization_name
        varchar address_line
        float latitude
        float longitude
    }

    NGO_PROFILES {
        int id PK
        int user_id FK
        varchar organization_name
        varchar registration_number
        varchar address_line
        float latitude
        float longitude
        float service_radius_km
        float daily_capacity_kg
        boolean is_verified
    }

    FRESH_DONATIONS {
        int id PK
        varchar uuid UK
        int donor_id FK
        int ngo_id FK
        varchar food_name
        text description
        int quantity_servings
        varchar image_url
        float latitude
        float longitude
        varchar freshness_label
        float freshness_score
        float confidence_score
        float estimated_safe_hours
        varchar status
        datetime matched_at
        datetime accepted_at
        datetime picked_up_at
        datetime completed_at
        datetime expires_at
    }

    FRESH_DONATION_CLAIMS {
        int id PK
        int donation_id FK
        int ngo_id FK
        int requested_servings
        datetime created_at
    }

    INVENTORY {
        int id PK
        int owner_id FK
        varchar item_name
        int quantity
        date expiry_date
        float latitude
        float longitude
        boolean active
    }

    FOOD_BANKS {
        int id PK
        varchar name UK
        varchar email
        float latitude
        float longitude
        int capacity
    }

    DONATION_RECOMMENDATIONS {
        int id PK
        int inventory_id FK
        int food_bank_id FK
        float distance_km
        float score
        varchar status
    }

    DONATION_REQUESTS {
        int id PK
        int inventory_id FK
        int food_bank_id FK
        int owner_id FK
        int offered_quantity
        varchar status
    }

    DONATION_ALLOCATIONS {
        int id PK
        int donation_request_id FK
        int requested_quantity
        int allocated_quantity
        int remaining_quantity
        varchar status
    }

    PICKUP_SCHEDULES {
        int id PK
        int recommendation_id FK
        datetime scheduled_for
        text summary
    }

    DONATION_HISTORY {
        int id PK
        int recommendation_id FK
        int quantity
        varchar status
    }
```

Notes:

- FreshShare's external API `id` is `fresh_donations.uuid`; internal FKs use integer ids.
- `fresh_donations.ngo_id` stays null while a donation is `pending`/`matched`; multiple
  NGOs may claim, and the donor approving a claim assigns `ngo_id`, clears all claims and
  moves the donation to `accepted`. Partial approvals create a new `pending` remainder row.
- Waste-Hunter tables are unchanged from the original app, except `users` now carries
  `role` (default `store`), `phone` and `is_active`.
