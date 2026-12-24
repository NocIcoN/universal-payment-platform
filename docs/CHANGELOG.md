# Changelog

Notable project changes are recorded here in reverse chronological order.

## 2026-12-20 — Logout no longer clears the cookie when revocation fails

- `POST /auth/logout` previously cleared the refresh cookie in a `finally` block, so a database failure during revocation removed the browser's copy while the server-side session stayed valid. The controller now revokes first and clears the cookie only afterwards. Infrastructure errors propagate as a server error (`500`, generic body) with no `Set-Cookie` header, and the cookie remains for a retry.
- Unchanged: unknown, expired, or already-revoked tokens and requests without a cookie still return `200 { success: true }` and clear the cookie. CSRF and Origin checks, cookie attributes, token TTL, rotation, reuse detection, and rate limiting are untouched.
- Added 8 logout regression tests to `apps/api/test/auth.http.test.ts` (success and family revocation, database failure in `updateMany` and in `findUnique`, no-cookie and malformed-cookie idempotency, unknown/revoked/expired tokens, deletion-cookie attribute parity including `Secure`/`SameSite=None`, forged-origin logout). The API suite is now 59 tests.
- Dashboard: corrected the sign-out-incomplete notice on the login page, which claimed the user was signed out although the cookie now survives a failed revocation.

## 2026-12-18 — Secure session cookie, CSRF protection, and dashboard foundation

Backend
- The refresh token is now delivered only as an `HttpOnly` cookie (`upp_refresh`, `Path=/api/v1/auth`, 30-day `Max-Age`, `Secure` in production, `SameSite=Strict` by default). It is no longer accepted in request bodies and never appears in JSON responses.
- `POST /auth/refresh` and `POST /auth/logout` read the cookie. Rejected or revoked refresh tokens clear the cookie. Logout clears it only after revocation has succeeded (see the 2026-12-20 entry).
- Added `CsrfOriginGuard` on `/auth/login`, `/auth/refresh`, and `/auth/logout`: the `Origin` header must match `DASHBOARD_ORIGIN` and `X-Requested-With: upp-dashboard` must be present. Requests without `Origin` are rejected.
- CORS now uses the exact `DASHBOARD_ORIGIN` list (multiple origins supported) with an explicit method and header allow-list. Wildcards and non-https production origins fail at startup.
- `GET /auth/me` now returns `{ id, email, role, merchantId, merchant }` (previously `{ sub, role, merchantId }`). `merchant` carries `id`, `name`, `slug`, `status` so merchant users can see their own identity.
- `POST /auth/login`, `/refresh`, and `/logout` return `200` (previously the NestJS default `201` for POST). Auth responses send `Cache-Control: no-store`.
- Removed `RefreshTokenDto` and `LogoutDto`. Extracted shared HTTP setup into `app.setup.ts` so tests run the production configuration.
- Added `test` scripts and 51 API tests (unit and HTTP integration with in-memory Prisma/Redis fakes).

Dashboard (`apps/dashboard`)
- Replaced the scaffold page with: design tokens and component styles, IBM Plex (self-hosted via Fontsource), typed API client with single-flight refresh (cross-tab via Web Locks) and one-shot retry, in-memory access token, session restore on load, protected role-aware shell, login, Super Admin overview / merchant directory / create / detail (edit, activate, suspend with confirmation), and Merchant overview / transactions / business profile.
- Capabilities the API does not offer (payment metrics, transactions, API keys, provider configuration, merchant user provisioning) are shown as explicit "not available" states. No sample data is rendered.
- Security headers added in `next.config.ts` (CSP with `frame-ancestors 'none'` and API-restricted `connect-src`, nosniff, referrer policy).
- New dependencies: `lucide-react`, `@fontsource-variable/ibm-plex-sans`, `@fontsource/ibm-plex-mono`, dev: `vitest`.
- Added 61 Vitest tests (50 unit, 11 live-API contract tests that are skipped unless `UPP_CONTRACT_API_URL` is set).

Verification limits
- Persistence-level behaviour (Prisma queries, migrations, real Redis) was **not run** in the authoring environment, which had no Postgres, Redis, or Prisma query engine. Tests use in-memory fakes that model the same semantics. Run the Codespaces checklist in `docs/AI_HANDOFF.md`.
- No browser was available, so visual rendering, responsive layout, and keyboard behaviour were not exercised in a real browser.

## 2026-12-02 — Phase 1A Merchant Management foundation

- Extended Prisma with User, UserRole, ApiKeyEnvironment, and merchant business profile fields while preserving existing merchant IDs and relations.
- Added a global Prisma module/service to the NestJS API.
- Added Super Admin bootstrap-token protected merchant endpoints for create, list, detail, profile update, and status update.
- Added DTO validation, pagination, search, duplicate-slug conflict handling, and not-found handling.
- Added SUPER_ADMIN_BOOTSTRAP_TOKEN to .env.example. This is a temporary provisioning gate, not final dashboard authentication; it fails closed if unset or shorter than 32 characters.
- Migration, Prisma Client generation, typecheck, build, and runtime API tests remain pending Codespaces verification.
- No payment processing, provider integration, or dashboard authentication was introduced.

## 2026-12-02 — Codespaces workflow documentation

- Added repeatable Codespaces setup and session-start guidance.
- Documented environment setup, dependency installation, Docker services, Prisma generation/migrations, app startup, and safe shutdown.
- Clarified that repository inspection is not equivalent to runtime testing.
- No payment processing behavior changed in this documentation update.
