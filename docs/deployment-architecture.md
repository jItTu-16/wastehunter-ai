# Deployment Architecture

## Local development (zero configuration)

- Backend: `uvicorn app.main:app --reload --port 8000` from `backend/` after
  `pip install -r requirements.txt`. Uses SQLite automatically.
- AI service: `uvicorn app.main:app --port 8001` from `ai-service/` after
  `pip install -r requirements.txt`. Required only for the FreshShare photo flow.
- Frontend: `npm install && npm run dev` from `frontend/`; open
  `http://localhost:5173` for Waste-Hunter and `http://localhost:5173/freshshare.html`
  for the FreshShare flow. Vite serves both HTML entries from the single project.

## Docker Compose (full stack)

`docker-compose.yml` at the repo root runs four services on a shared bridge network:
`db` (PostgreSQL 16 with a healthcheck), `ai-service` (port 8001), `backend` (port 8000)
and `frontend` (nginx serving the built Vite app on port 5173). `docker compose up --build`
starts the full stack. Schema creation/migration happens inside the backend lifespan
(`ensure_legacy_schema()` + `Base.metadata.create_all`), so no separate migration
entrypoint is required.

```mermaid
flowchart TB
    subgraph Host
        Browser -->|:5173| FE
    end
    subgraph "docker network: wastehunter-net"
        FE[frontend nginx]
        BE[backend :8000]
        AI[ai-service :8001]
        DB[(postgres :5432)]
        VOL[(pgdata volume)]
        UP[(uploads volume)]
    end
    Browser -->|http://localhost:8000 API| BE
    BE --> DB
    DB --- VOL
    BE -->|POST /predict| AI
    BE --> UP
```

The frontend build receives `VITE_API_BASE_URL=http://localhost:${BACKEND_PORT:-8000}` as
a build argument; the FreshShare entry appends `/api/v1`. nginx serves static files with
SPA fallback to `index.html`; `freshshare.html` is an actual file in the build output so
it is served directly. Backend image uploads live in the `uploads` volume and are served
by FastAPI under `/uploads`.

## Production target (cloud-agnostic reference)

```mermaid
flowchart TB
    Users((Users)) --> CDN[CDN / Static Hosting\n(frontend build: index.html + freshshare.html)]
    Users --> LB[Load Balancer / Reverse Proxy]
    LB --> BE1[backend instance]
    LB --> BE2[backend instance]
    BE1 --> AI[ai-service\n(CPU/GPU instance)]
    BE2 --> AI
    BE1 --> PG[(Managed PostgreSQL / Supabase)]
    BE2 --> PG
    BE1 --> OBJ[(Object Storage\nS3-compatible, for images)]
    BE2 --> OBJ
```

Practical mapping:

- **Frontend:** static build (`npm run build` -> `frontend/dist`) on Vercel/Netlify/
  Cloudflare Pages/nginx. Both `index.html` and `freshshare.html` are emitted.
- **Backend + AI service:** containers on Render/Railway/Fly.io, or a single small VM via
  `docker-compose` for a demo deployment.
- **Database:** managed PostgreSQL (Supabase/Neon/RDS) in place of the compose `db`
  service - only `DATABASE_URL` changes. SQLite remains the local default.
- **Image storage:** the local `uploads` volume is fine for demos; replace
  `app/fresh/storage.py` with an S3-compatible implementation behind the same interface
  for production.

## Scaling notes

- The backend is stateless (JWT, no server-side sessions), so horizontal scaling behind a
  load balancer works if uploads move to shared object storage.
- The AI service is the heaviest component (OpenCV/PyTorch); it scales independently of
  the backend and is the place to add GPU capacity or a managed inference endpoint.
- `MatchingService` uses bounding-box SQL pre-filtering plus Python Haversine; move to
  PostGIS `ST_DWithin`/`ST_Distance` if the NGO table grows into the thousands.
