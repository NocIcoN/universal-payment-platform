# Frontend pilot handoff

Branch `feat/frontend-pilot-payments`, based on `feat/backend-pilot-handoff`. Not merged. No backend files changed.

## Changes
- Admin overview uses `GET /dashboard/admin/summary` (recent merchants still from `GET /merchants`). The unavailable "Payment activity" notice is unchanged.
- Merchant overview: status counts from `GET /dashboard/merchant/summary`, five recent payments.
- Transactions: status filter and pagination in the URL (`GET /payments`), stacked rows on narrow screens.
- New payment detail page (`GET /payments/:id`).
- Amounts are formatted as strings; UNKNOWN reads "Not yet known".
- Reused as is: session restore/refresh/logout, role gating, sidebar, merchant list/detail/create/edit/status.

## Results
- `pnpm typecheck` (dashboard): passed.
- `pnpm test` (dashboard): 53 passed, 11 skipped (live API contract suite).
- `pnpm build` (dashboard): passed.
- Not done: run against a live API, browser check of layout/keyboard/session restore, component tests for the new screens, root-level and backend tests.

## Decision to confirm
IDR amounts are treated as whole rupiah (`"150000"` = Rp 150.000). ISO 4217 lists two minor digits for IDR, so the backend should state this in the contract.

## Remaining backend dependencies
1. Midtrans Snap transaction creation, notifications and status sync. Until then there is no checkout.
2. `POST /payments` creates an internal record only; no create screen was built.
3. Merchant user provisioning (needed before Melval can sign in).
4. API keys, provider configuration, audit events, password reset.
5. Runtime verification of summary endpoints; payment responses should omit `idempotencyKey` and `requestHash`.
