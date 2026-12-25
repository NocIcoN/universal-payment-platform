# Product Requirements Document — Frontend
## Universal Payment Platform (UPP)

- **Document status:** Draft for MVP implementation
- **Audience:** Frontend engineer / Claude Code
- **Application:** `apps/dashboard`
- **Primary stack:** Next.js 15 App Router, React 19, TypeScript
- **Backend:** NestJS REST API, base path `/api/v1`
- **Initial pilot:** Melval Labskin
- **User roles:** `SUPER_ADMIN`, `MERCHANT`

---

## 1. Purpose

Build a responsive, secure operational dashboard for a multi-tenant payment orchestration platform. The dashboard gives platform operators tools to manage merchants and gives each merchant a restricted view of its own payment activity and configuration.

The frontend is a presentation and interaction layer. It must not implement payment business rules, decide authoritative payment status, calculate settlement, or bypass backend authorization. All authorization and tenant isolation must be enforced by the API.

This PRD is intended to let frontend implementation proceed against a stable, explicitly documented API contract while backend implementation continues. Where an endpoint is not yet implemented, the UI must use a typed API client and a clearly isolated mock/dev adapter only if explicitly enabled in development. Never silently ship mock data as real operational data.

## 2. Product goals

1. Provide reliable sign-in and session handling for Super Admin and Merchant users.
2. Give Super Admin a clear platform-level view and merchant lifecycle management.
3. Give Merchant users a clear view of their own transactions and payment operations.
4. Expose payment/provider configuration and API credential lifecycle without revealing secrets.
5. Make payment state, errors, pending/unknown outcomes, and operational actions understandable.
6. Work on desktop, tablet, and mobile with accessible forms, tables, and navigation.
7. Keep frontend/backend integration typed, testable, and independent of presentation components.

### Success criteria

- A valid user can sign in, refresh an expired access session, and sign out.
- A user can only see navigation and pages appropriate to their role.
- Super Admin can list, create, inspect, edit, activate, and suspend merchants through API-backed flows.
- Merchant users cannot access another merchant's records by changing URLs, query parameters, or browser state.
- Transaction lists and details show API-returned data, status, amount, currency, timestamps, and provider references accurately.
- No API secret, refresh token, provider credential, or payment card data is written to browser local storage, logs, analytics, or error messages.
- All primary workflows expose loading, empty, success, validation, permission, network, and server-error states.

## 3. Out of scope for this frontend MVP

- Public merchant registration and self-service merchant onboarding.
- Customer checkout pages or hosted payment pages (separate product surface).
- Card data collection or storage.
- Wallet, balance, fund custody, or settlement execution.
- Automatic provider failover and automatic retry of ambiguous payments.
- Advanced BI, arbitrary report builder, cohort analytics, and forecasting.
- Multi-level approval workflows and granular custom role management.
- Full Wix/WooCommerce plugin UI or platform-specific integration wizard.
- Editing raw webhook payloads or manually marking a payment as settled.
- Any frontend-only simulation of successful payment.

## 4. User roles and permissions

### 4.1 SUPER_ADMIN

Platform operator. May:
- View platform overview and merchant directory.
- Create a merchant.
- View and edit merchant business profile.
- Change merchant lifecycle status where the backend permits.
- Inspect platform-level payment/operational summaries if corresponding API endpoints are available.
- Access platform audit/operational screens only when the backend exposes authorized data.

Must not:
- See plaintext merchant API secrets after initial creation.
- Change a payment's financial status directly from the browser.
- Bypass backend role checks.

### 4.2 MERCHANT

Merchant account user, associated with exactly one merchant for normal merchant operations. May:
- View own merchant overview.
- View and filter own transactions/payment attempts.
- Inspect transaction details and provider status/reference.
- View own merchant profile and configuration.
- Create/revoke API keys if the API contract and permission policy enable it.
- Configure provider credentials only through a secure backend workflow and only when explicitly supported.

Must not:
- View merchant directory or other merchants.
- Supply or override merchant scope in request bodies to access other tenants.
- Access Super Admin routes by typing their URL.
- See plaintext provider credentials after they have been stored.

### 4.3 Role handling

- Role is read from the authenticated API response, never from a user-editable form or local storage.
- Frontend route guards improve UX only; backend guards remain authoritative.
- Unknown, missing, or unsupported roles must fail closed and route to an access-denied/session-invalid state.
- Do not invent roles such as finance/operator/support until backend schema and authorization policy define them.

## 5. Information architecture and routes

Use Next.js App Router. Suggested route structure:

```text
/login

/(protected)
  /admin
    /overview
    /merchants
    /merchants/new
    /merchants/[merchantId]
    /transactions              (only if platform endpoint is provided)
  /merchant
    /overview
    /transactions
    /transactions/[paymentId]
    /settings/profile
    /settings/api-keys
    /settings/providers        (only when provider config API is ready)
  /access-denied
```

The authenticated layout should select the correct navigation shell based on the authenticated user's role. Avoid duplicate implementations of shared UI primitives, tables, form fields, status badges, date filters, and error states.

### Navigation

**Super Admin**
- Overview
- Merchants
- Transactions / Operations (render only when API is available)
- Account / Sign out

**Merchant**
- Overview
- Transactions
- Settings
  - Business profile
  - API keys
  - Payment providers (when available)
- Account / Sign out

Do not show dead navigation links. If a feature is not in the release, omit it or label it as unavailable only when there is a deliberate product decision.

## 6. Functional requirements

### FR-01 — Authentication

Login page:
- Email and password fields with client-side format/required validation.
- Password visibility toggle.
- Submit state prevents duplicate submissions.
- Generic credential error; do not reveal whether an email exists.
- Handle 401 invalid credentials, 429 rate limited, and 503 authentication service unavailable.
- Provide accessible labels, keyboard operation, and focus management.

Session:
- Use an API client wrapper with centralized base URL, JSON parsing, typed errors, and request correlation ID support if supplied by backend.
- Preferred production design: short-lived access token held in memory and rotating refresh token in an HttpOnly, Secure, SameSite cookie set by the API. Frontend JavaScript must never read the refresh cookie.
- If current development API temporarily returns refresh token in JSON, treat this as a development-only contract and do not persist it to localStorage/sessionStorage. Coordinate the final cookie contract with backend before production.
- Do not store access or refresh tokens in localStorage. Avoid sessionStorage as a substitute for a secure refresh cookie.
- On 401, attempt at most one coordinated refresh for concurrent requests; retry the original request once. If refresh fails, clear in-memory auth state and redirect to login.
- Do not refresh recursively; do not retry unsafe payment-creation requests automatically unless the API contract provides idempotency semantics.
- Sign out calls backend logout, clears in-memory session/query cache, and redirects to login. If API logout fails, clear local UI state and show a non-sensitive message.
- Handle multiple tabs conservatively; do not create refresh-token rotation races. If cross-tab coordination is implemented, do not expose tokens through BroadcastChannel/local storage.

### FR-02 — Protected routes and role-aware shell

- Protected pages require a valid authenticated session.
- Fetch current user from `GET /auth/me` after initial load/refresh.
- Super Admin pages require `SUPER_ADMIN`; merchant pages require `MERCHANT`.
- On 401 redirect to login; on 403 show access denied; on 5xx show recoverable error.
- Do not render protected data before session validation completes (avoid flashing another role's page).
- Clear cached server data on logout and on account/role change.

### FR-03 — Super Admin merchant directory

Merchant list:
- Paginated table with search by name/slug/email where supported.
- Columns: merchant name, slug, legal name (if returned), contact email, status, created date, actions.
- Loading skeleton, empty state, no-results state, API error state.
- Search should be debounced; pagination and filters represented in URL query parameters when practical.
- Do not fetch all merchants and paginate only in browser.

Create merchant:
- Fields based on backend DTO: name, slug, legal name, contact email, phone, website (only fields actually accepted by API).
- Client validation is for usability; server validation response is authoritative.
- Display field-level errors when backend provides them; otherwise show a concise form-level error.
- Prevent duplicate submissions.
- On success, show confirmation and navigate to merchant detail/list.
- Do not create a user/password in this form unless the backend explicitly introduces an invitation workflow.

Merchant detail/edit:
- Display profile and current lifecycle status.
- Edit only editable business profile fields.
- Status change requires explicit confirmation and a clear explanation of operational impact.
- Do not allow client-side mass assignment of `id`, `slug`, `status`, role, or privilege fields unless the corresponding endpoint explicitly permits them.
- Display API 404/409/400 errors correctly.

### FR-04 — Merchant overview

- Show summary cards only for metrics returned by backend: payment volume, successful payments, pending payments, failed payments, and period comparison where supported.
- Provide date range selection with explicit timezone presentation.
- Show recent transactions with link to transaction detail.
- Show loading, no-data, partial-data, and API failure states.
- Do not calculate financial totals from paginated transaction rows or fabricate chart values.
- If metrics endpoint is not yet available, show a clear “data not available” state; do not ship hardcoded sample values.

### FR-05 — Transaction list

- Paginated API-backed table.
- Recommended columns: created time, payment/order reference, customer/order label only if safe and returned, amount, currency, provider, status, and action.
- Filters: date range, status, provider, and searchable reference only where API supports them.
- Status labels must map from backend enum through a single typed mapping. Unknown status must render as “Unknown” with neutral styling, not be treated as success.
- Show currency-aware formatting using integer minor units and currency exponent rules; do not use floating point for financial calculations. Prefer backend-formatted amounts if provided.
- Preserve filter state in query parameters where practical.
- Never infer final payment success from a browser redirect.

### FR-06 — Transaction detail and payment attempt timeline

- Display internal payment ID/reference, merchant order reference, amount/currency, internal status, provider, provider reference, creation/update times, and available customer metadata with appropriate masking.
- Show payment attempts/events as a chronological timeline when backend exposes them.
- Clearly distinguish internal status from provider status.
- Pending/unknown state must not be presented as failed or successful.
- Show a warning when the provider outcome is ambiguous and reconciliation is pending.
- Do not expose full provider secrets or raw sensitive payloads.
- No “mark as paid” button.
- Any cancel/refund/retry action must be hidden until backend endpoint, authorization, idempotency, and business rules are explicitly delivered. No optimistic success for financial actions.

### FR-07 — Merchant API keys

Only implement when API key endpoints and policy are available:
- List key metadata: name, environment (TEST/LIVE), created time, last-used time, revoked state.
- Create key with a user-provided label and environment if permitted.
- Show plaintext key once immediately after creation, with copy action and prominent warning that it cannot be retrieved again.
- Never persist plaintext key in browser storage, logs, URL, analytics, or application state beyond the transient reveal component lifecycle.
- Revoke key with confirmation and refresh the list.
- Clearly distinguish TEST and LIVE keys; default to TEST.
- Do not build a fake key generator in the browser.

### FR-08 — Provider configuration

Only implement when backend credential management is ready:
- Display provider connection status and environment.
- Allow authorized users to configure supported provider credentials through TLS-protected API.
- Backend must encrypt credentials at rest. Frontend never reads back secret values; after save show masked/“configured” state only.
- Separate sandbox and live environments and require explicit confirmation for live configuration.
- Show provider capability/activation state returned by backend; do not assume Midtrans SNAP or any Xendit product is enabled.
- Do not add raw webhook secret reveal or copy functionality after initial provisioning.

### FR-09 — Notifications and feedback

- Consistent toast/inline feedback for successful non-financial settings updates and recoverable errors.
- Financial state changes should be reflected only after authoritative API response/refetch.
- Avoid success toasts when request outcome is unknown.
- Do not put secrets, full tokens, raw credentials, or sensitive provider payloads in notifications.

### FR-10 — Audit and support visibility

- Render audit history only when backend exposes it and applies authorization/redaction.
- Show actor, action, target, and timestamp where available.
- Never let frontend edit or delete immutable financial audit records.

## 7. API integration contract

All endpoints use `/api/v1`. The following are known from the current project work or proposed contracts. Treat proposed endpoints as integration requirements, not proof that they are implemented. Backend PRD and implementation must reconcile the final contract before integration testing.

### Known/currently established routes

| Method | Route | Purpose |
| --- | --- | --- |
| POST | `/auth/login` | Authenticate with email/password |
| POST | `/auth/refresh` | Rotate refresh token/session |
| POST | `/auth/logout` | Revoke refresh-token family |
| GET | `/auth/me` | Get authenticated principal |
| GET | `/merchants` | Paginated merchant list (Super Admin) |
| POST | `/merchants` | Create merchant (Super Admin) |
| GET | `/merchants/:id` | Merchant detail (Super Admin) |
| PATCH | `/merchants/:id` | Update merchant profile (Super Admin) |
| PATCH | `/merchants/:id/status` | Update merchant status (Super Admin) |

The current development login implementation has returned a refresh token in its JSON response for testing. This must be reviewed and replaced with the agreed secure cookie/session contract before production use.

### Proposed contracts required by the dashboard

These routes are requirements for backend planning and must be confirmed before the frontend relies on them:

| Method | Proposed route | Purpose |
| --- | --- | --- |
| GET | `/dashboard/admin/summary` | Platform overview metrics |
| GET | `/dashboard/merchant/summary` | Merchant overview metrics |
| GET | `/payments` | Tenant-scoped paginated payments |
| GET | `/payments/:id` | Payment detail and attempts/events |
| POST | `/payments` | Create a payment with idempotency key |
| GET | `/merchant/api-keys` | List merchant key metadata |
| POST | `/merchant/api-keys` | Create key; reveal plaintext once |
| POST | `/merchant/api-keys/:id/revoke` | Revoke key |
| GET | `/merchant/provider-configurations` | List provider/environment configuration metadata |
| PUT | `/merchant/provider-configurations/:provider/:environment` | Create/update encrypted provider credentials |
| GET | `/audit-events` | Authorized, redacted audit history |

API conventions:
- Use JSON and consistent error envelopes.
- Use server-side pagination and documented filters/sort order.
- Include currency and integer minor-unit amount fields for money.
- Return stable enums and ISO-8601 timestamps with timezone.
- Support idempotency for payment creation; frontend sends a unique idempotency key per user intent and must not generate a new one on a network retry of the same intent.
- Include pagination metadata and request/correlation IDs where possible.
- Never trust a merchant ID from frontend for merchant-scoped endpoints; API derives scope from JWT/session principal.
- Return 401 for unauthenticated, 403 for unauthorized, 404 for absent/inaccessible resources according to anti-enumeration policy, 409 for conflicts, 422/400 for validation according to API convention, 429 for rate limit, and 5xx for service errors.
- The backend PRD must publish OpenAPI/Swagger schemas and example responses before final frontend integration.

## 8. UX and visual direction

Create a professional, restrained fintech operations interface:
- Clear information hierarchy and high data density without visual clutter.
- Neutral surfaces, readable typography, consistent spacing, and restrained status colors.
- Desktop-first operational tables that adapt to mobile using horizontal scroll or a card layout without hiding critical information.
- Persistent sidebar on desktop; accessible drawer/navigation on mobile.
- Consistent page title, breadcrumb where useful, primary action, filters, and content region.
- Use skeletons rather than layout shifts.
- Destructive or security-sensitive actions require confirmation.
- Avoid decorative charts that do not answer an operational question.

Do not imitate a specific third-party dashboard pixel-for-pixel. Use a coherent UPP design system with reusable tokens and components.

## 9. Technical implementation requirements

- Next.js App Router, React, TypeScript strict mode.
- Use Server Components by default; Client Components only for interactive state/forms/tables requiring it.
- Build a typed API client module; do not scatter raw `fetch` calls across components.
- Centralize API base URL in a public, non-secret environment variable such as `NEXT_PUBLIC_API_BASE_URL`. Never put secrets in `NEXT_PUBLIC_*`.
- Validate untrusted API responses at the boundary where appropriate; do not trust TypeScript types as runtime validation.
- Use a query/cache library only if added deliberately; define invalidation and logout clearing.
- Keep forms schema-driven where useful; server errors must map into form feedback.
- Avoid storing financial or sensitive information in browser persistence.
- Use error boundaries and a consistent not-found/forbidden/error experience.
- Add unit tests for formatters, status mapping, route access logic, and API error handling.
- Add component/integration tests for login, merchant CRUD, transaction filtering, and logout.
- Add end-to-end tests for role isolation and session expiration once backend is available.
- Ensure `pnpm typecheck` and `pnpm build` pass.

## 10. Accessibility and responsive requirements

- Meet WCAG 2.1 AA as a target.
- Every input has a programmatic label and accessible error association.
- All workflows usable by keyboard; visible focus indicator.
- Dialogs trap focus and return focus on close.
- Tables have semantic headers and accessible names.
- Status must not be communicated by color alone.
- Respect reduced-motion preferences.
- Support narrow mobile viewport without clipped forms/actions.

## 11. Security requirements

- Never put refresh tokens in localStorage/sessionStorage.
- Never log passwords, access/refresh tokens, API keys, provider secrets, card data, or full sensitive payloads.
- Do not embed private backend credentials in Next.js client bundles.
- Do not treat frontend route hiding as authorization.
- Do not trust merchant ID, role, status, price, amount, or payment outcome supplied by browser state.
- Sanitize/render user-controlled strings safely; do not inject HTML.
- Avoid exposing stack traces or raw backend exception bodies to users.
- Handle 429 with a retry-after message if provided; do not implement tight automatic retry loops.
- Do not automatically repeat payment creation after timeout unless reusing the exact same idempotency key and the backend contract explicitly supports safe replay.

## 12. Acceptance criteria / Definition of Done

### Foundation
- [ ] Responsive authenticated shell and login page.
- [ ] Typed API client, centralized error handling, and environment configuration.
- [ ] Session bootstrap, refresh coordination, logout, and protected routes.
- [ ] Role-based navigation for SUPER_ADMIN and MERCHANT.

### Super Admin
- [ ] Merchant directory, pagination, search.
- [ ] Create merchant with server validation.
- [ ] Merchant detail and editable profile.
- [ ] Status change with confirmation and API response handling.
- [ ] No merchant data leakage into merchant-role views.

### Merchant
- [ ] Merchant overview using real API metrics or explicit unavailable state.
- [ ] Transaction list, filters, pagination, and detail view when endpoints exist.
- [ ] Profile and API key screens only when corresponding backend APIs are ready.
- [ ] No fabricated transactions, balances, charts, or payment statuses.

### Quality and security
- [ ] Loading, empty, validation, 401, 403, 404, 409, 429, and 5xx states handled.
- [ ] No sensitive token/secret persisted in browser storage or logs.
- [ ] Keyboard/accessibility and responsive checks completed.
- [ ] Unit/component tests added for critical flows.
- [ ] `pnpm typecheck`, `pnpm build`, and `git diff --check` pass.
- [ ] README and handoff documentation updated with actual implementation status.

## 13. Suggested implementation sequence

1. Inspect existing `apps/dashboard`, root scripts, lint/test setup, and current API DTOs. Do not replace existing working configuration without justification.
2. Add design tokens, typography, app shell, sidebar, header, responsive navigation, and reusable primitives.
3. Add typed API client, error model, auth state/session bootstrap, protected route layouts.
4. Implement login, logout, refresh handling, and role-aware navigation.
5. Implement Super Admin merchant directory/create/detail/edit/status workflows.
6. Implement Merchant overview and transaction screens against agreed API schemas. If endpoints are pending, build against typed interfaces and explicit development fixtures only.
7. Implement API key/provider settings only after backend contracts are approved.
8. Add tests, accessibility/responsive review, and loading/error/empty states.
9. Run typecheck/build; document endpoints still blocked by backend.
10. Do not mark a workflow complete unless it has been exercised against the real API.

## 14. Instructions to the coding agent (Claude)

- First inspect the repository and current branch. Report the existing dashboard structure before editing.
- Read `README.md`, this PRD, `docs/IMPLEMENTATION_BLUEPRINT.md`, and `docs/DEVELOPMENT_WORKFLOW.md`.
- Preserve the monorepo structure and existing API/database packages. Do not rewrite backend files as part of frontend implementation.
- Work in small, reviewable commits or logical changes. Do not overwrite unrelated user changes.
- Do not add dependencies without explaining why; prefer the existing stack.
- Do not invent backend routes as if they already exist. Separate implemented endpoints from proposed endpoints.
- Do not use permanent mock data. If fixtures are needed for UI development, isolate them behind an explicit development-only adapter and make the UI visibly indicate demo data.
- Do not store tokens/secrets in browser storage or commit any environment file.
- Do not implement payment business logic in the browser.
- Before finishing, report changed files, implemented screens, API dependencies/blockers, tests run with exact outcomes, and any security assumptions requiring backend confirmation.


---

## 15. Pilot scope amendment — authoritative release decision (2026-12-18)

This section is an explicit scope decision and **overrides broader or optional requirements elsewhere in this draft** where they conflict.

### 15.1 Release target

The first release is a limited production-intent pilot for **Melval Labskin**. UPP remains multi-tenant in architecture and authorization, but only the pilot merchant and designated Super Admin users are in the initial rollout. Do not build a public multi-merchant onboarding product for this release.

### 15.2 Provider scope

- Implement **Midtrans only** for the pilot.
- Start with Midtrans Sandbox and verify the exact Midtrans product/API mode enabled for the pilot account. Do not assume SNAP or any other product is enabled.
- Xendit is deferred to a later phase. Do not add Xendit navigation, forms, adapter assumptions, provider selector options, mock configuration, or acceptance criteria to the pilot frontend.
- Provider abstractions should not leak Midtrans-specific details into generic payment UI, but do not over-engineer a second provider before the first one is proven.

### 15.3 Pilot frontend screens — required

1. **Login and session:** email/password, session bootstrap, logout, expiry handling, 429/503 feedback.
2. **Super Admin — merchant management:** list/search, create or inspect the Melval Labskin merchant, edit permitted profile fields, activate/suspend with confirmation. No public registration.
3. **Merchant — overview:** real API-backed payment counts/volume and recent activity only where backend metrics exist. If unavailable, show a clear unavailable/empty state, never invented numbers.
4. **Merchant — transactions:** paginated list, status/date/reference filters supported by API, detail view with internal payment status and Midtrans attempt/reference information.
5. **Merchant — API keys:** include only if backend API-key lifecycle is implemented in the pilot. Reveal a newly created secret once; never persist it in browser storage.
6. **Provider status/configuration:** for the pilot, show Midtrans connection/environment metadata only if backend exposes it. Do not expose a generic provider management UI. Credential entry can remain a controlled backend/admin operation; the browser must never read stored secrets back.

### 15.4 Explicitly deferred from pilot

- Xendit integration and UI.
- Public merchant signup, invitation portal, and self-service onboarding.
- Generic multi-provider configuration screens.
- Advanced analytics, custom reports, forecasting, and exports unless operationally essential.
- Refunds, partial refunds, void/cancel, manual payment status override, and manual settlement.
- Automatic failover, automatic retries of ambiguous payment attempts, and provider routing rules.
- Wix/WooCommerce plugins and broad merchant SDK distribution.
- Customer checkout/hosted payment page design as a separate frontend surface, unless the agreed pilot integration specifically requires a UPP-hosted page. For the initial integration, use the verified Midtrans flow returned by backend.
- Additional roles and approval workflows.

### 15.5 Frontend/backend boundary for the pilot

- Frontend does not call Midtrans directly. It calls UPP API only.
- Frontend never decides whether a payment is successful; it renders the server-authoritative status.
- Payment creation must use the backend's idempotency contract. The frontend must reuse the same idempotency key for safe replay of the same user intent and must not silently create a second payment after an ambiguous timeout.
- Do not add a manual “mark as paid” control.
- Merchant scope is derived by backend from the authenticated principal. The frontend must not submit a merchant ID to select another tenant.
- Midtrans credentials and webhook secrets are never returned to the browser.
- A successful browser redirect is not proof of payment; display pending/processing until backend confirms the authoritative outcome.

### 15.6 Pilot acceptance criteria

The pilot frontend is ready for backend integration when:
- [ ] Login/session and role-aware access work against the agreed API contract.
- [ ] Super Admin can manage the pilot merchant through the API.
- [ ] Merchant user can only access Melval Labskin's own dashboard and transactions.
- [ ] Transaction list/detail accurately renders API status, amount, currency, timestamps, and Midtrans references.
- [ ] Pending/unknown states are visibly distinct from success and failure.
- [ ] No fake payment metrics, fake transaction rows, or fake provider success states are shipped.
- [ ] No Xendit UI or unsupported payment operation is presented as available.
- [ ] Sensitive tokens and provider credentials are not stored in browser persistence or logs.
- [ ] Loading, empty, validation, unauthorized, forbidden, rate-limit, network, and server-error states are handled.
- [ ] Typecheck, production build, and relevant frontend tests pass.

### 15.7 Implementation priority for Claude

Implement in this order:
1. Inspect existing dashboard and preserve repository conventions.
2. Shared layout/design primitives and responsive navigation.
3. Typed API client and auth/session handling.
4. Login and role-aware route protection.
5. Super Admin merchant management.
6. Merchant overview.
7. Merchant transaction list and detail.
8. API key UI only after the actual backend API contract is confirmed.
9. Midtrans metadata/status view only if the API provides it.
10. Tests, accessibility, responsive review, and implementation handoff.

Do not implement deferred features to make the dashboard look more complete. Report every screen that is blocked by a missing backend endpoint rather than replacing it with permanent mock data.
