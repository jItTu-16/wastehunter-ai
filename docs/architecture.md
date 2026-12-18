# Waste-Hunter + FreshShare - Unified Architecture

## 1. Overview

This repository is a single AI-assisted food-rescue platform combining two complementary
workflows behind one FastAPI backend, one PostgreSQL/SQLite database, one React frontend
and a shared `ai-service`:

1. **Waste-Hunter (expiry-driven rescue)** - a store logs batches with quantity and expiry
   date. A background pipeline scans batches near expiry, ranks them, matches them to a
   nearby NGO, prepares a pickup summary, drafts a simulated donation email and tracks the
   NGO's reply and stock allocation.
2. **FreshShare (photo-driven freshness)** - a donor photographs surplus cooked food. The
   `ai-service` assesses freshness from the image (freshness label, score, confidence and
   estimated safe hours). The backend geo-matches the donation to verified NGOs, who can
   claim it; the donor approves (optionally partially, splitting a remainder donation) or
   rejects claims, and the assigned NGO advances pickup through to completion.

Both workflows share the same `users` table, JWT auth stack, uploads directory and
SQLite-by-default / PostgreSQL-optional database. The app runs with zero configuration.

## 2. System components

| Component | Responsibility | Tech |
|---|---|---|
| `frontend/` | Single React app with two HTML entries: `index.html` (Waste-Hunter store app) and `freshshare.html` (FreshShare donor/NGO app) | React 19, TypeScript, Vite, Tailwind CSS 4, TanStack Query, React Router, Leaflet |
| `backend/` | Unified API: store auth/inventory/pipeline/inbox plus `/api/v1` FreshShare auth, users, donations, claims and NGOs | FastAPI, SQLAlchemy 2, Pydantic 2, APScheduler, SQLite or PostgreSQL |
| `ai-service/` | Photo freshness prediction | FastAPI, OpenCV (default heuristic), optional PyTorch EfficientNet-B0 |
| Database | System of record (SQLite file by default, PostgreSQL 16 under Docker/Supabase) | SQLAlchemy 2 |
| Uploads | Donated food photos stored on disk and served from `/uploads` | Filesystem volume |

`ai-service` is an isolated process/container communicating over HTTP so heavy CV/ML
dependencies do not bloat the backend runtime.

## 3. High-level architecture

```mermaid
flowchart LR
    subgraph Client["Single React frontend (Vite)"]
        WH["index.html - Waste-Hunter store app (BrowserRouter)"]
        FS["freshshare.html - FreshShare donor/NGO app (HashRouter)"]
    end

    subgraph Backend["FastAPI backend (:8000)"]
        LEGACY["Store routes: /auth, /inventory, /recommendations, /donation/send, /emails, /allocations, /dashboard"]
        FRESH["/api/v1 FreshShare routes: auth, users, donations, claims, ngos"]
        AUTH["Shared users table + JWT auth"]
        PIPE["PipelineService + APScheduler"]
        SVC["Fresh donation services + MatchingService"]
        REPO["Repositories / SQLAlchemy"]
    end

    subgraph AI["ai-service (:8001)"]
        PRE["OpenCV preprocessing + contour food detection"]
        SCORE["Heuristic freshness scorer (or EfficientNet-B0 when weights exist)"]
    end

    DB[(SQLite or PostgreSQL)]
    FSSTORE[(uploads volume)]

    WH -->|Bearer token| LEGACY
    FS -->|Bearer token /api/v1| FRESH
    LEGACY --> AUTH
    FRESH --> AUTH
    LEGACY --> PIPE --> REPO
    FRESH --> SVC --> REPO
    SVC -->|POST /predict| PRE --> SCORE
    REPO --> DB
    SVC -->|image file| FSSTORE
    PIPE --> DB
```

## 4. Request flow: photo-based donation lifecycle

```mermaid
sequenceDiagram
    participant Donor
    participant FE as freshshare.html
    participant BE as FastAPI backend
    participant AI as ai-service
    participant NGO
    participant DB as Database

    Donor->>FE: Upload photo + food details
    FE->>BE: POST /api/v1/donations (multipart, donor JWT)
    BE->>BE: Save image to uploads/
    BE->>AI: POST /predict (image)
    AI-->>BE: freshness_label, freshness_score, confidence, detected_food, safe hours
    alt no food detected
        BE-->>FE: 422 NO_FOOD_DETECTED
    else not recommended
        BE->>DB: Insert fresh_donations status=rejected
        BE-->>FE: 201 rejected donation (no matching)
    else fresh enough
        BE->>DB: Insert fresh_donations status=pending
        BE->>DB: Find verified NGOs in bounding box + score
        BE-->>FE: 201 pending donation + matched_ngo_count
    end
    NGO->>BE: POST /api/v1/donations/{id}/claim
    BE->>DB: Insert fresh_donation_claims + mark matched
    Donor->>BE: GET /api/v1/donations/{id}/claims
    Donor->>BE: POST /claims/{ngo_id}/approve {accepted_servings}
    BE->>DB: Assign ngo_id, status=accepted, split remainder donation if partial
    NGO->>BE: PATCH /status picked_up -> completed
```

## 5. Request flow: expiry-driven rescue lifecycle

1. Store adds inventory via `POST /inventory` (and can edit/delete).
2. `PipelineService.run` scans active batches inside `EXPIRY_DAYS_THRESHOLD` days, creates
   ranked `DonationRecommendation` rows with `PickupSchedule` summaries, expiry
   notifications and simulated alert emails. It runs on startup, after inventory changes,
   and every minute when `SCHEDULER_ENABLED=true`.
3. Store reviews suggestions and sends offers via `POST /donation/send`.
4. An outgoing email is recorded in the simulated inbox (`EmailLog` + `EmailItem`).
5. `POST /emails/{id}/simulate-reply` validates requested quantities, allocates stock
   first-come-first-served, reduces inventory, notifies other pending NGOs and records
   `DonationAllocation` / `DonationHistory`.

## 6. Backend structure

```text
backend/
  app/
    main.py          # App factory, lifespan (schema migration, seeding, pipeline), CORS, routers, /uploads mount
    config.py        # Unified settings (SQLite default, Postgres normalisation, AI/auth/upload settings)
    database.py      # Engine + session factory, SQLite foreign keys
    auth.py          # bcrypt hashing, JWT create, current_user dependency
    models.py        # Legacy Waste-Hunter tables + unified User + FreshShare tables (fresh_donations, claims, profiles)
    schemas.py       # Legacy API schemas
    services.py      # Pipeline, email simulation, allocation, exhaustion handling
    agents.py        # Expiry, discovery, matching, logistics agents
    llm_email.py     # Optional Groq drafting with deterministic HTML templates
    seed.py          # Demo store/inventory + 8 Dehradun food banks
    scheduler.py     # APScheduler one-minute pipeline
    fresh/
      routes.py      # /api/v1 auth, users, donations, ngos + AppError handlers
      services.py    # FreshShare auth, profile and donation lifecycle services
      repositories.py
      matching.py    # Haversine, bounding box, demand/urgency scoring
      ai_client.py   # HTTP client for ai-service /predict
      storage.py     # Image validation + upload storage
      schemas.py     # Pydantic request/response models
      exceptions.py  # AppError hierarchy
  tests/             # pytest suite (legacy smoke tests + FreshShare API/matching tests)
```

## 7. Data model notes

- FreshShare tables use integer primary keys and a separate UUID column on
  `fresh_donations` exposed as the donation `id` in API responses.
- FreshShare enum fields are stored as portable `String` columns so the same schema works
  on SQLite and PostgreSQL.
- `users.role` distinguishes `store` (default for existing/new store accounts), `donor`
  and `ngo`. FreshShare profiles (`donor_profiles`, `ngo_profiles`) are one-to-one with
  `users`.
- Startup runs a lightweight `ensure_legacy_schema()` migration for older SQLite databases
  and then `Base.metadata.create_all(engine)`.

## 8. Non-goals / documented simplifications

- Email is simulated in the database; no SMTP/IMAP provider is integrated.
- The default freshness scorer is an explainable OpenCV heuristic; fine-tuned
  EfficientNet-B0 weights are optional and not shipped (`ai-service/models/` is empty).
- Food-region detection uses OpenCV contour analysis rather than a trained detector.
- FreshShare profiles self-verify at registration; no admin vetting panel.
- Matching scans a bounding box and computes Haversine in Python rather than PostGIS.
