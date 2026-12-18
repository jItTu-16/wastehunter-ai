# Routing Plan

## Backend routes

The unified FastAPI app in `backend/app/main.py` mounts:

1. **Store API** at the root (`/auth`, `/inventory`, `/foodbanks`, `/recommendations`,
   `/matching`, `/donation/send`, `/emails`, `/notifications`, `/allocations`,
   `/donation/status`, `/dashboard`, `/health`) - implemented in `app/main.py`.
2. **FreshShare API** under `/api/v1` - aggregated in `app/fresh/routes.py`:
   `/api/v1/auth`, `/api/v1/users`, `/api/v1/donations`, `/api/v1/ngos`.
3. **Uploads** static files at `/uploads`.
4. **OpenAPI docs** at `/docs` and `/redoc`.

```text
/api/v1
├─ /auth
│  ├─ POST   /register
│  ├─ POST   /login
│  └─ GET    /me
├─ /users
│  ├─ GET    /me
│  └─ PATCH  /me
├─ /donations
│  ├─ POST   /
│  ├─ GET    /
│  ├─ GET    /{id}
│  ├─ GET    /{id}/nearby-ngos
│  ├─ POST   /{id}/claim
│  ├─ GET    /{id}/claims
│  ├─ POST   /{id}/claims/{ngo_id}/approve
│  ├─ POST   /{id}/claims/{ngo_id}/reject
│  ├─ PATCH  /{id}/status
│  └─ DELETE /{id}
└─ /ngos
   ├─ GET    /
   ├─ GET    /me/donations
   └─ GET    /{ngo_id}
```

## Frontend routes

The unified frontend is one Vite project with two HTML entries:

### Waste-Hunter store app (`frontend/index.html` -> `src/main.tsx`, BrowserRouter)

| Path | Component | Access |
|---|---|---|
| `/welcome` | `Landing` | public |
| `/login` | `Login` | public |
| `/register` | `Register` | public |
| `/` | `Dashboard` | protected |
| `/inventory` | `Inventory` | protected |
| `/suggestions` | `Suggestions` | protected |
| `/emails`, `/emails/:id` | `EmailLogs`, `EmailDetail` | protected |
| `/active`, `/history` | `ActiveDonations`, `History` | protected |
| `/notifications` | `Notifications` | protected |
| `/ngos` | `Ngos` | protected |
| `/profile` | `Profile` | protected |

The sidebar also links to the FreshShare entry at `/freshshare.html`.

### FreshShare donor/NGO app (`frontend/freshshare.html` -> `src/freshshare/main.tsx`, HashRouter)

`@` is aliased to `src/freshshare` in Vite/TypeScript for this entry. Hash routing
(`/freshshare.html#/login`, `#/dashboard`, ...) keeps the nested flow static-host friendly.

| Hash path | Component | Access |
|---|---|---|
| `#/` | `Landing` | public |
| `#/login` | `Login` | public (redirects if authenticated) |
| `#/register` | `Register` | public; Donor / NGO role toggle |
| `#/dashboard` | `Dashboard` | protected, role-aware |
| `#/donations/new` | `UploadFood` | donor only |
| `#/donations/:id` | `DonationDetails` | protected |
| `#/ngos/nearby` | `NearbyNgos` | donor only |
| `#/pickups` | `PickupTracking` | ngo only |
| `*` | `NotFound` | public |

The FreshShare `ProtectedRoute` wraps role-gated routes, reading `freshshare_auth` from
localStorage via its `AuthContext`; the store app uses `waste-hunter-token` + the shared
backend JWT. Both tokens authenticate against the same `users` table.
