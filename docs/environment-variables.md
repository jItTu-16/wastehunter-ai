# Environment Variables

All backend settings are optional for local development: with no `.env`, the API uses a
local SQLite database (`backend/waste_hunter.db`), seeds the demo store and Dehradun NGOs,
and serves the photo flow from the same process. `.env.example` at the repo root documents
every variable.

## backend/.env

| Variable | Default / example | Description |
|---|---|---|
| `DATABASE_URL` / `SUPABASE_DB_URL` | `sqlite:///./waste_hunter.db` | SQLite path/URI or PostgreSQL/Supabase URL. `postgres://` and `postgresql://` are normalised to `postgresql+psycopg://`. |
| `SECRET_KEY` | `development-only-change-me` | JWT signing secret; change outside demos. |
| `ALGORITHM` | `HS256` | JWT signing algorithm. |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `1440` | JWT lifetime for both auth flows. |
| `EXPIRY_DAYS_THRESHOLD` | `3` | Days before expiry for Waste-Hunter recommendations. |
| `SCHEDULER_ENABLED` | `true` | Run the expiry pipeline every minute. |
| `SEED_DEMO` | `true` | Seed the demo store and demo inventory. |
| `GROQ_API_KEY` | unset | Optional model-written email drafts; deterministic templates are used without it. |
| `GROQ_MODEL` | `llama-3.3-70b-versatile` | Groq model when a key is set. |
| `AI_SERVICE_URL` | `http://127.0.0.1:8001` | Base URL for the freshness AI service. |
| `AI_SERVICE_TIMEOUT_SECONDS` | `15` | HTTP timeout for AI calls. |
| `UPLOAD_DIR` | `<project root>/uploads` | Directory for uploaded food photos, mounted at `/uploads`. |
| `MAX_UPLOAD_SIZE_MB` | `8` | Rejects larger images. |
| `CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173,https://wastehunter-ai.vercel.app` | Comma-separated allowed origins. |

## ai-service/.env

| Variable | Default / example | Description |
|---|---|---|
| `MODEL_WEIGHTS_PATH` | `models/freshness_efficientnet.pt` | Optional fine-tuned EfficientNet-B0 weights. If absent, the heuristic OpenCV scorer is used. |
| `DEVICE` | `cpu` | `cpu` or `cuda` for the optional deep model. |
| `MAX_IMAGE_DIM` | `640` | Resize cap before inference. |
| `MIN_FOOD_REGION_AREA_FRACTION` | `0.04` | Minimum contour area fraction to count as food. |
| `LOG_LEVEL` | `INFO` | Python logging level. |

## frontend/.env

| Variable | Default / example | Description |
|---|---|---|
| `VITE_API_BASE_URL` | `http://127.0.0.1:8000` | Backend origin. The store app calls it directly; the FreshShare entry appends `/api/v1` automatically (an already-suffixed URL is also accepted). |
| `VITE_MAP_DEFAULT_LAT` | `20.5937` | Default map center (India) when geolocation is denied. |
| `VITE_MAP_DEFAULT_LNG` | `78.9629` | Default map center longitude. |

## docker-compose (root .env)

| Variable | Default | Description |
|---|---|---|
| `POSTGRES_USER` | `wastehunter` | PostgreSQL user. |
| `POSTGRES_PASSWORD` | `wastehunter` | PostgreSQL password. |
| `POSTGRES_DB` | `wastehunter` | PostgreSQL database name. |
| `POSTGRES_PORT` | `5432` | Host-mapped port. |
| `BACKEND_PORT` | `8000` | Host-mapped backend port. |
| `AI_SERVICE_PORT` | `8001` | Host-mapped AI service port. |
| `FRONTEND_PORT` | `5173` | Host-mapped frontend port. |
| `SECRET_KEY` | `change-me-to-a-long-random-string` | JWT secret for the compose backend. |
| `GROQ_API_KEY` | empty | Optional Groq key passed to the backend. |

No third-party API keys are required: freshness inference runs locally and email is
simulated in the database.
