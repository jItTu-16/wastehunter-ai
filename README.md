<p align="center"><img src="assets/Readmelogo.png" alt="Waste-Hunter / FreshShare AI logo" height="300" width="300"></p>

> **Waste-Hunter + FreshShare AI** is a unified AI-assisted food-rescue platform. It combines
> **expiry-driven inventory rescue** for stores (Waste-Hunter) with **photo-based freshness
> assessment and NGO geo-matching** for surplus cooked food (FreshShare) in one backend, one
> database, one frontend and one shared AI service.

![License](https://img.shields.io/badge/License-MIT-green.svg)
![Python](https://img.shields.io/badge/Python-3.11+-blue.svg)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688.svg)
![React](https://img.shields.io/badge/React-19-61DAFB.svg)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue.svg)

---

## What's inside

### 1. Waste-Hunter - expiry-driven rescue (store workflow)

- Inventory batches are logged with quantity and expiry date.
- A background pipeline finds batches inside the expiry window (3 days by default), ranks
  them by urgency, matches the nearest NGO and prepares a pickup suggestion.
- The store reviews AI suggestions, sends a donation offer and the email is recorded in a
  database-backed simulated inbox.
- The NGO's reply is validated against the offer; stock is allocated
  first-come-first-served, inventory is reduced and history/notifications are updated.

### 2. FreshShare - photo-driven freshness (donor → NGO workflow)

- Donors photograph surplus cooked food; the `ai-service` predicts a freshness label
  (`fresh`, `moderately_fresh`, `consume_soon`, `not_recommended`), score, confidence and
  estimated safe hours.
- The backend matching service filters verified NGOs by bounding box + Haversine distance,
  applies a capacity check and ranks by distance and urgency.
- Donors see matched NGOs on a Leaflet map. Multiple NGOs can claim an open donation; the
  donor approves one claim (optionally partially, which splits a remainder donation) or
  rejects claims until none remain.
- The assigned NGO advances the pickup lifecycle: `accepted -> picked_up -> completed`.

Both flows share one `users` table with roles (`store`, `donor`, `ngo`) and JWT auth.

---

## Quick start (zero configuration)

You do **not** need Supabase, PostgreSQL, Groq or any API key. The backend creates a local
SQLite database (`backend/waste_hunter.db`), seeds eight Dehradun NGOs plus a demo store
with inventory, and runs the expiry pipeline immediately.

### 1. Backend (port 8000)

```bash
cd backend
python -m venv .venv
.\.venv\Scripts\activate        # Windows
# source .venv/bin/activate     # macOS / Linux
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

- API: <http://127.0.0.1:8000> - docs at <http://127.0.0.1:8000/docs>
- Health: <http://127.0.0.1:8000/health>
- Uploaded food photos are served from `/uploads`.

### 2. AI service (port 8001) - required for FreshShare photo uploads

```bash
cd ai-service
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --port 8001
```

The service works out of the box on the OpenCV heuristic backend (no model weights
needed). Optional fine-tuned EfficientNet-B0 weights can be dropped into
`ai-service/models/` - see [`docs/ai-workflow.md`](docs/ai-workflow.md).

### 3. Frontend (port 5173)

```bash
cd frontend
npm install
npm run dev
```

The single Vite project serves two entries:

| Entry | URL | Description |
|---|---|---|
| Waste-Hunter store app | <http://localhost:5173> | Expiry pipeline, inventory, AI suggestions, simulated inbox |
| FreshShare donor/NGO app | <http://localhost:5173/freshshare.html> | Photo freshness upload, claims, approvals, pickup tracking |

The sidebar in the Waste-Hunter app links to the FreshShare flow, and FreshShare's navbar
links back to Waste-Hunter. Both point at `http://127.0.0.1:8000` by default.

### 4. Demo logins

| App | Email | Password |
|---|---|---|
| Waste-Hunter demo store | `demo@wastehunter.app` | `demo1234` |

FreshShare donors and NGOs can register directly from `/freshshare.html#/register`; no
seed accounts are required. Store accounts use the same backend and can sign in with
`/auth/login`.

---

## Docker Compose (full stack)

```bash
docker compose up --build
```

Starts PostgreSQL 16 (`db`), `ai-service` (:8001), `backend` (:8000) and `frontend`
(:5173, nginx serving both HTML entries). Copy `.env.example` to `.env` if you want to
override ports, credentials or `GROQ_API_KEY`.

---

## Configuration

All settings are optional locally. See [`.env.example`](.env.example) and
[`docs/environment-variables.md`](docs/environment-variables.md).

| Variable | Default | Purpose |
|---|---|---|
| `DATABASE_URL` / `SUPABASE_DB_URL` | SQLite `backend/waste_hunter.db` | PostgreSQL/Supabase URL or SQLite path |
| `SECRET_KEY` | `development-only-change-me` | JWT signing key |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `1440` | Session/token lifetime |
| `EXPIRY_DAYS_THRESHOLD` | `3` | Days before expiry for expiry recommendations |
| `SCHEDULER_ENABLED` | `true` | Run the expiry pipeline every minute |
| `SEED_DEMO` | `true` | Seed demo store/inventory |
| `AI_SERVICE_URL` | `http://127.0.0.1:8001` | Freshness AI service |
| `UPLOAD_DIR` | `<repo>/uploads` | Image storage directory |
| `MAX_UPLOAD_SIZE_MB` | `8` | Image upload limit |
| `CORS_ORIGINS` | localhost + deployed frontend | Comma-separated CORS origins |
| `GROQ_API_KEY` | unset | Optional LLM email drafting (templates used without it) |

Startup runs a lightweight compatibility migration for older SQLite databases and creates
all tables (legacy store tables + FreshShare tables) automatically.

---

## Project structure

```text
waste-hunter/
├─ backend/
│  ├─ app/
│  │  ├─ main.py          # Unified FastAPI app: store routes + /api/v1 mount + lifespan/CORS/uploads
│  │  ├─ config.py        # Unified settings
│  │  ├─ database.py      # Engine/session, SQLite foreign keys
│  │  ├─ auth.py          # bcrypt + JWT for shared users
│  │  ├─ models.py        # Unified User + store tables + fresh_donations/claims/profiles
│  │  ├─ schemas.py       # Store API schemas
│  │  ├─ services.py      # Pipeline, simulated inbox, allocations
│  │  ├─ agents.py        # Expiry/discovery/matching/logistics agents
│  │  ├─ llm_email.py     # Optional Groq drafting + HTML templates
│  │  ├─ seed.py          # Demo store/inventory + 8 Dehradun food banks
│  │  ├─ scheduler.py     # APScheduler pipeline
│  │  └─ fresh/           # FreshShare routes, services, repositories, matching, AI client, storage
│  ├─ tests/              # pytest: store smoke + FreshShare API/matching suites
│  ├─ requirements.txt / requirements-dev.txt
│  └─ Dockerfile
├─ ai-service/            # FastAPI freshness service (OpenCV + optional EfficientNet-B0)
│  ├─ app/                # preprocessing, detector, classifier, inference, main
│  ├─ tests/              # pytest suite
│  ├─ training/           # optional fine-tuning pipeline
│  └─ Dockerfile
├─ frontend/
│  ├─ index.html          # Waste-Hunter store entry
│  ├─ freshshare.html     # FreshShare donor/NGO entry
│  ├─ src/                # Store app (pages, layouts, components, contexts, services)
│  ├─ src/freshshare/     # FreshShare app (pages, components, hooks, services)
│  ├─ nginx.conf / Dockerfile
│  └─ vite.config.ts      # Multi-page build + scoped "@" alias to src/freshshare
├─ docs/                  # Merged architecture, API, schema, ER, auth, routing, UI, AI, deployment docs
├─ docker-compose.yml
├─ SYNOPSIS.md / SYNOPSIS.docx
├─ Waste-Hunter-Project-Explainer.pdf
└─ README.md
```

---

## API overview

Full details in [`docs/api-spec.md`](docs/api-spec.md); interactive OpenAPI at `/docs`.

**Store API (Waste-Hunter):** `/auth/signup`, `/auth/login`, `/auth/me`, `/inventory`,
`/foodbanks`, `/recommendations`, `/recommendations/approve`, `/donation/send`, `/emails`,
`/emails/{id}/simulate-reply`, `/allocations`, `/donation/status`, `/notifications`,
`/dashboard`, `/health`.

**FreshShare API (`/api/v1`):** `/auth/register`, `/auth/login`, `/auth/me`, `/users/me`,
`/donations` (multipart create, list, detail, nearby NGOs, claim, claims list,
approve/reject claim, status update, cancel), `/ngos` (list, detail, my claimed donations).

---

## Tests

```bash
# Backend: pytest (SQLite test DB, mocked AI client)
cd backend
pip install -r requirements-dev.txt
pytest

# AI service
cd ai-service
pytest
```

The backend suite covers FreshShare auth, registration, donations, multi-claim/approve/split
flows, pickup status transitions, matching math and a unified store smoke flow. The
ai-service suite covers image preprocessing, detection, heuristic freshness scoring and the
FastAPI endpoints.

Frontend build check:

```bash
cd frontend
npm run build     # tsc -b && vite build (emits index.html + freshshare.html)
```

---

## Documentation

- [`docs/architecture.md`](docs/architecture.md) - unified architecture and request flows
- [`docs/api-spec.md`](docs/api-spec.md) - full endpoint reference and error envelope
- [`docs/database-schema.md`](docs/database-schema.md) & [`docs/er-diagram.md`](docs/er-diagram.md) - unified schema
- [`docs/ai-workflow.md`](docs/ai-workflow.md) - freshness scoring, labels, safe-hours estimate
- [`docs/ngo-matching-algorithm.md`](docs/ngo-matching-algorithm.md) - bounding box, Haversine, scoring
- [`docs/auth-flow.md`](docs/auth-flow.md) - shared JWT auth/RBAC across both flows
- [`docs/routing-plan.md`](docs/routing-plan.md) & [`docs/ui-sitemap.md`](docs/ui-sitemap.md) - API + UI routing
- [`docs/deployment-architecture.md`](docs/deployment-architecture.md) & [`docs/environment-variables.md`](docs/environment-variables.md) - deployment and configuration
- [`SYNOPSIS.md`](SYNOPSIS.md) / [`SYNOPSIS.docx`](SYNOPSIS.docx) - BCA 311 summer training synopsis
- [`Waste-Hunter-Project-Explainer.pdf`](Waste-Hunter-Project-Explainer.pdf) - project explainer

---

## License

MIT - see [`LICENSE`](LICENSE).
