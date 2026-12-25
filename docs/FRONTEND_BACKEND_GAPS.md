# Frontend ↔ backend gaps

What the dashboard needs and the API does not provide yet. The dashboard shows each of these as an explicit "not available" state and does not fabricate data.

| # | Gap | Effect in the dashboard | Needed from the backend |
| --- | --- | --- | --- |
| 1 | No way to create or invite merchant users | A merchant can be created and activated but nobody can sign in to it. The merchant detail page says so. | Endpoint (Super Admin) to create/invite a merchant user, using the existing `MerchantInvitation` model: create invitation, accept with password set, revoke, list users per merchant. |
| 2 | Payment list/detail exist; no provider integration | Dashboard shows records; no checkout. Responses also expose `idempotencyKey` and `requestHash` (not displayed). | Midtrans contract; drop internal fields from responses. |
| 3 | Summary endpoints exist, not verified at runtime | Both overviews use them. | HTTP role and merchant-isolation tests. |
| 4 | No API key endpoints (model exists) | No API key screen. | Create (secret returned once), list (prefix/metadata only), revoke; merchant-scoped by principal. |
| 5 | No provider configuration / Midtrans status endpoint | No Midtrans screen. | Non-secret metadata only (environment, configured yes/no, last verified); secrets write-only. |
| 6 | `contactEmail` cannot be cleared | The edit form blocks removing an existing contact email. | Accept `null` (or empty string) for `contactEmail` in `UpdateMerchantDto`, and make optional fields nullable. |
| 7 | Merchant users cannot read their own merchant details beyond `/auth/me` | Business profile is read-only identity (name, slug, status). | `GET /merchant/profile` scoped to the principal, if contact fields should be visible. |
| 8 | 429 lacks `Retry-After` | Generic wait guidance. | Set `Retry-After` from the Redis key TTL in the login limiter. |
| 9 | No audit events | No activity/audit screen. | `GET /audit-events` and server-side recording of sign-ins and status changes. |
| 10 | No password change / reset for merchant users | None in UI. | Change-password endpoint and an admin-initiated reset flow. |

Contract changes made in this phase that other clients must know about:

- `/auth/login`, `/auth/refresh`, `/auth/logout` return `200` instead of `201`.
- Refresh and logout take the cookie, not a body. Requests need `Origin` and `X-Requested-With: upp-dashboard`.
- `/auth/me` returns `{ id, email, role, merchantId, merchant }` instead of `{ sub, role, merchantId }`.
