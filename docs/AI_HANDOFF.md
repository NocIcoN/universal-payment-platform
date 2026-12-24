# AI Collaborator Handoff

Use this file as the shared starting point when continuing work with ChatGPT, Claude Code, Perplexity, or another coding assistant.

## Project

- Repository: https://github.com/NocIcoN/universal-payment-platform
- Product: multi-tenant payment orchestration platform.
- Pilot merchant: Melval Labskin.
- Pilot provider: Midtrans, sandbox-first. Xendit is deferred until the pilot is evaluated (PRD section 15).
- Stack: NestJS, Next.js, PostgreSQL, Prisma, Redis, pnpm/Turborepo.
- Dashboard roles: Super Admin and Merchant.

## Locked architecture

- Modular monolith, not microservices.
- Merchant provisioning in Phase 1 is Super Admin only; public self-registration is out of scope.
- One merchant may have multiple users. Super Admin users are not associated with a merchant.
- Never trust browser redirects as proof of payment; authenticate and idempotently process provider webhooks.
- Store money as integer minor units. Never store card PAN/CVV.
- No wallet, stored balance, fund custody, or independent settlement in MVP.

## Current state (2026-12-18)

- Phase 1A merchant management and Phase 1 authentication (login, JWT access token, rotating refresh token with reuse detection, logout, RBAC, Redis login rate limiter) exist in the API. The temporary `x-super-admin-token` bootstrap guard is gone; merchant routes require a Super Admin JWT.
- The refresh token now lives only in an `HttpOnly` cookie and the auth routes are CSRF-protected. See `docs/AUTH_SECURITY.md`.
- The dashboard (`apps/dashboard`) has a design system, session handling, login, Super Admin merchant management, and a Merchant workspace foundation. See `docs/CHANGELOG.md` for the list and `docs/FRONTEND_BACKEND_GAPS.md` for what the API still lacks.
- There is no payment, transaction, API key, or provider API yet, so the dashboard shows none of those.

## Verify in Codespaces (not yet run by the assistant that wrote this)

The authoring sandbox had no Docker, Postgres, Redis, or Prisma query engine. Typecheck, build, unit/integration tests (in-memory fakes), and a dashboard-client-vs-live-API contract test were run there. These were **not run** and need a real environment:

1. `pnpm install`, start PostgreSQL and Redis, `pnpm db:generate`, review and apply migrations (`pnpm db:migrate`).
2. Ensure `.env` has `JWT_ACCESS_SECRET` (32+ characters) and `DASHBOARD_ORIGIN=http://localhost:3000` (in Codespaces use the forwarded dashboard URL; the API and dashboard must be same-site for `SameSite=Strict`, otherwise see `docs/AUTH_SECURITY.md`).
3. Provision a Super Admin with `apps/api/src/scripts/provision-super-admin.ts`.
4. `pnpm typecheck`, `pnpm test`, `pnpm build`, then `pnpm dev`.
5. In a browser: sign in, reload (session must restore), open the app in two tabs at once, create a merchant, activate and suspend it, sign out, and confirm the refresh cookie is `HttpOnly` in DevTools and absent from JSON responses.
6. Check keyboard navigation, the mobile layout, and focus visibility on every page. None of this was exercised in a real browser.

## Collaboration rules

- Inspect branch and working tree before editing; never overwrite uncommitted user changes.
- Use focused commits; update CHANGELOG and this handoff when project state changes.
- Record exact test results and distinguish passed, failed, and not run.
- Never commit .env, credentials, bootstrap tokens, private keys, or production data.
- Do not enable live payments without security, legal/regulatory, provider approval, webhook, reconciliation, and operational review.

## Next steps

- Run the verification list above and fix anything found.
- Close the gaps in `docs/FRONTEND_BACKEND_GAPS.md`, starting with merchant user provisioning (without it a merchant cannot sign in) and then the payment/transaction API.
- Configure `trust proxy` and add audit logging before any shared deployment.
- Replace `script-src 'unsafe-inline'` with nonces.
