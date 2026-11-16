<p align="center"><img src="assets/Readmelogo.png" alt="Daan AI / Waste-Hunter logo" height="320" width="320"></p>

> **Waste-Hunter (Daan AI)** is an AI-assisted food rescue platform. It watches a store's shelves for stock that is about to expire, ranks it by urgency, matches it to a nearby NGO, drafts the donation email, and tracks the reply, allocation and remaining inventory in one place.

![License](https://img.shields.io/badge/License-MIT-green.svg)
![Python](https://img.shields.io/badge/Python-3.11+-blue.svg)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688.svg)
![React](https://img.shields.io/badge/React-19-61DAFB.svg)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue.svg)

---

## Overview

Roughly a third of the food produced for people is wasted, while food banks in the same city struggle to fill their kitchens. The bottleneck is rarely goodwill — it is timing and coordination. A store manager notices a bread batch too late, does not know which NGO can take it, and the conversation gets lost in phone calls.

Waste-Hunter closes that gap with a single workflow:

- inventory batches are recorded with quantity and expiry date;
- a background pipeline finds batches inside the expiry window (3 days by default);
- an agent-style pipeline ranks them, finds the closest NGO and prepares a pickup suggestion;
- the store owner approves a suggestion, and a donation email is created;
- the NGO's reply is recorded with requested quantities and validated against the offer;
- stock is allocated first-come-first-served, inventory is reduced, and the result appears in history and notifications.

> **Demo note:** the current build simulates email inside the application database. No message is sent to a real NGO, and the NGO directory is seeded with sample Dehradun organisations.

---

## Quick start (zero configuration)

You do **not** need Supabase, Postgres, Groq or any API key. The backend creates a local SQLite file (`waste_hunter.db`) on first run, seeds eight Dehradun NGOs and a demo store, and generates recommendations immediately.

### 1. Backend

```bash
cd backend
python -m venv .venv
.\.venv\Scripts\activate        # Windows
# source .venv/bin/activate     # macOS / Linux
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

- API: <http://127.0.0.1:8000>
- Interactive docs: <http://127.0.0.1:8000/docs>
- Health check: <http://127.0.0.1:8000/health>

### 2. Frontend

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open <http://localhost:5173>. The frontend already points at `http://127.0.0.1:8000`, so no `.env` file is needed.

### 3. Sign in with the demo store

| Email | Password |
| --- | --- |
| `demo@wastehunter.app` | `demo1234` |

The demo account starts with five inventory batches (four inside the expiry window), pending AI suggestions, notifications and generated emails.

Prefer a clean account? Use **Create store account** on the login page; location defaults to Dehradun and can be edited manually or detected from the browser.

---

## Optional configuration

Create a `.env` in the **project root** only if you want to override the defaults. See `.env.example`.

| Variable | Default | Purpose |
| --- | --- | --- |
| `DATABASE_URL` / `SUPABASE_DB_URL` | `sqlite:///…/waste_hunter.db` | Postgres/Supabase connection string, or a SQLite path |
| `SECRET_KEY` | `development-only-change-me` | JWT signing key — change this outside a demo |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `1440` | Login session length |
| `EXPIRY_DAYS_THRESHOLD` | `3` | Days before expiry that make a batch eligible |
| `SCHEDULER_ENABLED` | `true` | Run the monitoring pipeline every minute |
| `SEED_DEMO` | `true` | Create the demo store and inventory on first start |
| `GROQ_API_KEY` | unset | Optional. Enables model-written email drafts; otherwise clean HTML templates are used |
| `GROQ_MODEL` | `llama-3.3-70b-versatile` | Model used when a Groq key is present |

Both `postgres://` and `postgresql://` URLs are normalised automatically (the driver becomes `postgresql+psycopg://`). Tables are created on startup, and a small migration helper adds newer columns to older SQLite databases.

---

## Features

### Inventory
- Add, edit and delete batches with quantity and expiry date
- Search from the global top bar
- Automatic expiry countdown and urgency levels
- Table on desktop, cards on mobile

### AI suggestions and matching
- Expiry agent filters active batches inside the threshold and sorts by days remaining
- Food-bank discovery uses Haversine distance from the store
- Matching picks the nearest NGO and computes a score from distance and urgency
- A pickup slot and summary are prepared for each recommendation
- Nothing is sent until the store owner approves

### Donation workflow
- Send a recommendation to the suggested NGO
- Simulated inbox with threads: offer, NGO reply, allocation confirmation, exhaustion notice
- Reply quantities are validated (`0 ≤ requested ≤ offered`) and must match the original items
- First-come-first-served allocation reduces inventory, retires empty batches and notifies other pending NGOs
- Active workflows and completed history views

### Notifications and network
- Expiry alerts, allocation updates and exhaustion notices
- Searchable NGO directory with capacity, distance and editable contact email
- Store profile with coordinates and account details

### Dashboard
- Batches, expiry-window count, pending suggestions, generated emails, units at risk
- Recent suggestions, inbox preview and quick actions

---

## Tech stack

**Frontend:** React 19, TypeScript 5, Vite 6, Tailwind CSS 4, React Router 7, TanStack Query 5, Axios, React Hook Form, Zod, Lucide icons.

**Backend:** FastAPI, SQLAlchemy 2, Pydantic 2, Uvicorn, APScheduler, python-jose (JWT), Passlib + bcrypt, SQLite or PostgreSQL (`psycopg`).

**Optional AI:** Groq chat completions for email drafting, with deterministic HTML fallbacks so the app never depends on the model being available.

**Email:** database-backed simulator only — no SMTP, IMAP or third-party email provider.

---

## Project structure

```text
waste-hunter/
├── backend/
│   └── app/
│       ├── main.py        # routes, lifespan seeding, CORS, health
│       ├── auth.py        # signup, login, JWT, password hashing
│       ├── models.py      # users, inventory, food banks, emails, allocations…
│       ├── schemas.py     # Pydantic request/response models
│       ├── agents.py      # expiry, discovery, matching, logistics agents
│       ├── services.py    # pipeline, email simulation, allocation rules
│       ├── llm_email.py   # Groq drafting + template fallbacks
│       ├── scheduler.py   # one-minute background pipeline
│       ├── seed.py        # demo store, inventory, eight Dehradun NGOs
│       └── config.py      # SQLite default, Postgres normalisation
├── frontend/
│   └── src/
│       ├── pages/         # landing, auth, dashboard, inventory, emails…
│       ├── layouts/       # sidebar shell + mobile drawer
│       ├── components/    # design-system primitives, illustrations
│       ├── contexts/      # auth session
│       ├── hooks/         # TanStack Query hooks
│       ├── services/api/  # axios client
│       └── styles/        # tokens, components, starfield background
├── SYNOPSIS.md            # BCA 311 summer training synopsis
├── SYNOPSIS.docx          # formatted synopsis document
└── README.md
```

---

## Design system

The interface uses a two-polarity dark theme built around a deep violet canvas, raised card surfaces and a single electric-lime accent for primary actions and healthy state. Pink is reserved for warnings and exhausted stock. Headings use Space Grotesk, body copy uses Rubik, and buttons are uppercase so actions read differently from content.

Tokens, component classes (`.btn`, `.card`, `.chip-lime`, `.email-body`) and the starfield background live in `frontend/src/styles/index.css`. Reusable primitives are in `frontend/src/components/common/ui.tsx`, and the hand-drawn sticker mascots are in `frontend/src/components/illustrations.tsx`.

The public `/welcome` page is a standalone tour of the design language; signed-in users can reach it from the sidebar.

---

## API overview

All endpoints below are documented interactively at `/docs`.

| Method | Path | Description |
| --- | --- | --- |
| `POST` | `/auth/signup` | Create a store account, returns a token |
| `POST` | `/auth/login` | Sign in |
| `GET` | `/auth/me` | Current store profile |
| `GET` | `/inventory` | List the signed-in store's batches |
| `POST` | `/inventory` | Add a batch |
| `PUT` | `/inventory/{id}` | Update a batch |
| `DELETE` | `/inventory/{id}` | Remove a batch |
| `GET` | `/recommendations` | Pending AI suggestions |
| `POST` | `/recommendations/approve` | Approve a suggestion |
| `POST` | `/donation/send` | Send a simulated donation offer |
| `GET` | `/emails` | Simulated inbox |
| `GET` | `/emails/{id}` | Thread detail |
| `POST` | `/emails/{id}/simulate-reply` | Record an NGO reply and allocate stock |
| `GET` | `/allocations` | Active and completed allocations |
| `GET` | `/notifications` | Store notifications |
| `GET` | `/foodbanks` | NGO directory |
| `PUT` | `/foodbanks/{id}` | Update NGO contact email |
| `GET` | `/dashboard` | Dashboard counters |
| `GET` | `/health` | Service health |

---

## Build and checks

```bash
cd frontend
npm run build     # tsc -b && vite build
npm run preview   # serve the production build
```

There is no automated test suite yet. Manual verification covers the full loop: add a batch → review suggestion → send offer → simulate reply → confirm allocation, inventory decrement and notifications. The backend logic is also exercised through `/docs`.

---

## Documentation

- [`SYNOPSIS.md`](SYNOPSIS.md) — BCA 311 summer training synopsis
- [`SYNOPSIS.docx`](SYNOPSIS.docx) — formatted, submission-ready version
- `/docs` — live OpenAPI documentation
- `/welcome` — product walkthrough inside the app

---

## Team — VOID

- [Arnav Thapliyal](https://github.com/Arnav-Thapliyal)
- [Narendra Singh Rawat](https://github.com/NarenRawat)
- [Anuj Nautiyal](https://github.com/Anuj-Nautiyal)
- [Devansh Devrani](https://github.com/Mav4693)
- [Abhishek Rawat](https://github.com/workabhirwt89-prog)

---

## License

MIT — see [`LICENSE`](LICENSE).
