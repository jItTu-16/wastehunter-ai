# Waste Hunter Frontend

Mock-only React 19 frontend for the Waste Hunter donation workflow.

## Run

```bash
npm install
npm run dev
```

## Structure

- `pages/` renders route content.
- `layouts/` owns shared navigation and application chrome.
- `components/` contains reusable UI, auth, loading, error, and modal primitives.
- `contexts/` provides mocked authentication and toast notifications.
- `services/mock/` exposes promise-based mock services; these are the future backend replacement boundary.
- `hooks/` provides placeholder TanStack Query hooks.
- `mock/` contains typed mock records and `types/` contains shared entities.

Backend integration will replace functions in `services/mock/` with API implementations, retaining page and hook contracts. `VITE_API_BASE_URL` is documented in `.env.example` but is intentionally unused.
