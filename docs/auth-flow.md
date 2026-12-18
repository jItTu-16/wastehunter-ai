# Authentication & Authorization Flow

## Mechanism

Stateless JWT bearer tokens (HS256), issued on login/register, containing `sub` (user id
as a string of the integer `users.id`) and `exp`. Both the Waste-Hunter store routes
(`app/auth.py`) and the FreshShare `/api/v1` routes (`app/fresh/routes.py`) validate the
same token and load the same unified `User` row. No refresh-token rotation exists
(`ACCESS_TOKEN_EXPIRE_MINUTES=1440` - 24h).

## Registration (`POST /api/v1/auth/register`)

```mermaid
sequenceDiagram
    participant FE
    participant BE
    participant DB

    FE->>BE: POST /api/v1/auth/register {role, email, password, ...}
    BE->>BE: Validate via discriminated Pydantic schema (DonorRegisterIn | NgoRegisterIn)
    BE->>BE: hash password (bcrypt)
    BE->>DB: INSERT users row (role, name, phone, address, lat/lng)
    BE->>DB: INSERT donor_profiles or ngo_profiles row (same transaction)
    BE-->>FE: 201 {access_token, user}
```

## Login

```mermaid
sequenceDiagram
    participant FE
    participant BE
    participant DB

    FE->>BE: POST /auth/login {email, password}
    BE->>DB: SELECT user by email
    BE->>BE: verify password hash
    alt invalid
        BE-->>FE: 401 INVALID_CREDENTIALS
    else valid
        BE->>BE: sign JWT {sub, role, exp}
        BE-->>FE: 200 {access_token, user}
    end
```

## Request authorization

FreshShare routes/pages depend on `fresh_current_user` (or the legacy `current_user` for
store routes), both of which decode the JWT and load the unified `User` row. Role-gated
FreshShare routes additionally depend on `require_donor` / `require_ngo`
(`require_role` in `app/fresh/routes.py`), which raises `403 ROLE_FORBIDDEN` on mismatch.
Ownership checks (e.g. only the donor who created a donation can view/approve/reject its
claims or delete it; only the assigned NGO can advance status; Waste-Hunter inventory and
inventory requests are scoped to `owner_id`) are enforced in the service layer.

The store signup/login routes (`/auth/signup`, `/auth/login`) create/authenticate a
`role="store"` user in the same table; FreshShare donors/NGOs can also sign in via the
store login endpoint because the credential check and JWT format are shared.

## Frontend session handling

- Waste-Hunter entry (`index.html`): `AuthContext` stores the JWT under
  `waste-hunter-token`; `axiosClient` attaches it and redirects to `/login` on 401.
- FreshShare entry (`freshshare.html`): its `AuthContext` stores `{token, user}` under
  `freshshare_auth`; its `axiosClient` appends `/api/v1`, attaches the token and redirects
  to `#/login` on 401. `ProtectedRoute` gates routes by auth state and role (see
  [[routing-plan]]).
