# Authentication and session security

Status: implemented on the dashboard-auth branch. Read together with `docs/PRD_FRONTEND.md` section 15.

## Tokens

| Token | Lifetime | Where it lives | Notes |
| --- | --- | --- | --- |
| Access token (JWT) | 15 minutes | JavaScript memory only | Sent as `Authorization: Bearer`. Lost on reload by design. |
| Refresh token | 30 days, rotating | `HttpOnly` cookie `upp_refresh` | Stored in the database only as a SHA-256 hash. |

Nothing is written to `localStorage`, `sessionStorage`, IndexedDB, or a script-readable cookie. A repository test fails if application code references them.

## Refresh cookie

`Set-Cookie: upp_refresh=<token>; Path=/api/v1/auth; Max-Age=2592000; HttpOnly; SameSite=Strict` (plus `Secure` in production).

- **Path** is scoped to the auth routes, so the browser never sends the cookie to merchant or payment endpoints.
- **SameSite** defaults to `Strict`. This is correct when the dashboard and API share a registrable domain (for example `app.example.com` and `api.example.com`, or `localhost` on different ports). If they are on different registrable domains the cookie will not be sent; set `AUTH_COOKIE_SAMESITE=none` together with `AUTH_COOKIE_SECURE=true` and understand that this widens the CSRF surface, which the checks below then carry alone.
- The API refuses to start with an insecure combination (for example `Secure=false` in production).
- `__Host-` prefixing is not used because it requires `Path=/`, which would defeat the narrow path.

## Rotation, reuse detection, revocation

Unchanged from the existing service and covered by tests:

- Every refresh consumes the presented token and issues a new one in the same family.
- Presenting a consumed token revokes the entire family, including the newest token.
- Logout revokes the family **before** the cookie is cleared. If revocation fails because of an infrastructure error (for example a database outage), the API returns a server error and leaves the cookie in place, so the browser still holds the credential and the user can retry. Clearing the cookie anyway would leave a live server-side session that nobody could revoke.
- A token that is unknown, expired, or already revoked is not an error: there is nothing left to revoke, so logout returns `200` and clears the stale cookie. A request with no cookie (or a malformed one) behaves the same way, which keeps logout idempotent.
- Merchant users are refused at login, refresh, and on every request once their merchant is not `ACTIVE`.

## CSRF

HttpOnly and SameSite do not replace a CSRF defence. Every `POST` to `/auth/login`, `/auth/refresh`, and `/auth/logout` must pass `CsrfOriginGuard`:

1. `Origin` must exactly match an entry in `DASHBOARD_ORIGIN`. Browsers always send `Origin` on POSTs. A missing header is rejected: the dashboard is the only intended client of cookie-authenticated routes, and non-browser clients have no CSRF exposure.
2. `X-Requested-With: upp-dashboard` must be present. A cross-site page cannot add a custom header without a CORS preflight, and the preflight is only approved for allow-listed origins.
3. CORS is credentialed only for the exact allow-listed origins; methods and headers are an explicit list.

Login is protected as well, which prevents login CSRF (forcing a victim into an attacker's account). A forged request is rejected before the token is read, so it cannot consume a legitimate refresh token.

Merchant and other API routes use the bearer token only and do not read cookies, so they are not CSRF-exposed.

## Dashboard session handling

- `restoreSession()` runs on load: refresh with the cookie, then `GET /auth/me`. A `401` means "not signed in"; network and `5xx` failures show a retry state and do **not** sign the user out.
- Concurrent refreshes would replay a rotating token and trigger reuse detection, so refreshes are serialised: one in-flight request per tab, and a Web Lock (`upp-auth-refresh`) across tabs. React StrictMode's double effect in development depends on this.
- A `401` on an authenticated request triggers one refresh and one retry. A request whose `401` arrived after another request already refreshed retries with the new token without rotating again. The refresh request is never retried, so there is no loop.
- If refresh is rejected, the token is cleared and the user is sent to sign-in with a "session ended" notice and a validated `next` path.
- The role comes from `GET /auth/me` and is validated at runtime; an unknown role fails closed. Route guards are a UX layer only; the API enforces roles on every request.

## Browser hardening

`next.config.ts` sets a Content-Security-Policy (`frame-ancestors 'none'`, `connect-src` limited to the dashboard and the API origin, `object-src 'none'`), `X-Content-Type-Options`, `X-Frame-Options`, a strict referrer policy, and a restrictive Permissions-Policy. `script-src` currently allows `'unsafe-inline'` because Next.js hydration needs it without a nonce middleware; moving to nonces is a hardening step for later.

## Known limitations and risks

- **A failed sign-out leaves the session active.** If the server cannot confirm revocation, the dashboard clears its in-memory token and shows a notice, but the cookie survives, so a reload restores the session until a later logout succeeds. Keeping the user visibly signed in until the server confirms is a possible UX follow-up.
- **Sign-out is per device.** Another open tab keeps its in-memory access token until it expires (at most 15 minutes), then fails to refresh and signs out.
- **Behind a reverse proxy**, `request.ip` is the proxy address unless Express `trust proxy` is configured, which would make the login rate limiter share one bucket. Configure it before production.
- **429 responses have no `Retry-After` header**, so the UI shows generic wait guidance.
- **The refresh cookie is not bound to a device**; theft of the cookie file still yields a session until reuse detection or logout. Device binding is out of scope for the pilot.
- **No audit log** records sign-ins, status changes, or failures yet.
- **Password change/reset** for merchant users does not exist; only `provision-super-admin` and `reset-super-admin-password` scripts exist.

## Tests

- `pnpm --filter @upp/api test`: cookie flags, absence of the refresh token in JSON, rotation, reuse detection and family revocation, logout, CSRF and origin rejection, CORS preflight, rate limiting, Redis outage (fails closed with 503), role enforcement, and startup configuration validation.
- `pnpm --filter @upp/dashboard test`: client refresh behaviour (single-flight, one retry, no loop, late 401), error mapping, session lifecycle, route access, redirect-path sanitising, and a guard against browser-storage use.
- Contract test of the dashboard client against a live API: start `apps/api/test/serve-fake.ts` (see its header comment), then run Vitest with `UPP_CONTRACT_API_URL=http://127.0.0.1:3001/api/v1`.

The API tests use in-memory stand-ins for Prisma and Redis. They verify application logic and the HTTP contract, not SQL, migrations, or Redis behaviour.
