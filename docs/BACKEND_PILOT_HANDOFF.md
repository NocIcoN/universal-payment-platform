# Backend pilot handoff

## Baseline and scope

Pilot terbatas Melval Labskin, Midtrans sandbox first, Xendit deferred. Baseline `55056b2`. Branch `feat/backend-pilot-handoff` adds dashboard summary endpoints and frontend roadmap. Not production-ready.

## Implemented on this branch

- `GET /api/v1/dashboard/admin/summary`: merchant totals by status, Super Admin.
- `GET /api/v1/dashboard/merchant/summary`: payment totals by status, merchant scoped.
- Service-level tests added; execution not yet verified on this branch.
- No schema migration required for summaries. Counts are separate queries and may vary during concurrent writes.

## Existing baseline

Payment CRUD foundation (create/list/detail), merchant auth, idempotency fingerprint and unique constraint, payment/provider models. Baseline user-reported API tests 72 passed and PostgreSQL test:db 4 passed, zero remaining integration merchants. These results predate this branch.

## Remaining backend milestones

1. Decide pilot checkout contract (proposed Midtrans Snap hosted redirect, sandbox only) and merchant credential provisioning. ProviderConfig exists but is not yet wired to a working integration. Do not assume credentials are configured.
2. Implement provider transaction creation and persistent attempt lifecycle. Handle concurrent requests, timeouts, retries, duplicate provider order IDs, and ambiguous outcomes without creating duplicate charges. Define recovery/reconciliation before enabling checkout.
3. Implement provider notifications and status synchronization using the current Midtrans documentation and verified provider status; never treat a browser redirect as payment confirmation. Handle duplicates and out-of-order events, match merchant/order/amount/currency, and record outcomes. Add tests for failure and replay.
4. Define merchant user provisioning and API key lifecycle for actual pilot merchant access. Existing dashboard auth is not equivalent to merchant server-to-server API credentials. Avoid exposing secrets in responses except one-time key issuance.
5. Run real PostgreSQL, Redis, HTTP, and Midtrans sandbox end-to-end tests; test pending, success, expiry, failure and retry. Document reconciliation and operational procedures.
6. Deployment: configure environment, migrations, HTTPS, dashboard origin, logging/monitoring, backup and rollback. Obtain provider approval and review before any live payment.

## Verification

Run in Codespaces or CI: `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm --filter @upp/api test:db` with isolated test DB. Dashboard summary HTTP role and merchant isolation tests are still needed. No real Midtrans transaction has been run on this branch.

## Provider reference

Midtrans Snap integration: https://docs.midtrans.com/docs/snap-snap-integration-guide
Notification: https://docs.midtrans.com/docs/https-notification-webhooks
Access keys: https://docs.midtrans.com/docs/access-keys

Use current provider documentation for credential requirements; signature secret and server key may differ. Keep all credentials outside Git.
