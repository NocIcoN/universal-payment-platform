# Universal Payment Platform (UPP)

Universal Payment Platform is a multi-tenant payment orchestration platform for merchants. The initial pilot merchant is **Melval Labskin**. The platform is designed to integrate licensed payment providers such as Midtrans and Xendit; UPP is not intended to hold customer funds, operate a wallet, or perform independent settlement.

> **Project status:** active development. The current repository contains the NestJS API foundation, Next.js dashboard scaffold, PostgreSQL/Prisma data layer, Redis integration, merchant management, and Phase 1B authentication/authorization work. Payment processing and provider integrations must not be treated as production-ready until their implementation and verification are complete.

## Product scope

### MVP surfaces
- **Super Admin Dashboard:** provision and manage merchants; access platform-level operational views.
- **Merchant Dashboard:** view merchant-scoped payment activity, transactions, payment configuration, and API credentials.
- **Payment Operations:** create and inspect payment attempts, view provider outcomes, and support reconciliation workflows.

### Initial providers
- Midtrans and Xendit, sandbox-first. Provider capabilities and account activation must be verified before enabling a payment method. Do not assume that a merchant has access to a particular product or API mode.

### Explicit non-goals
- No stored-value wallet, customer balance, fund custody, or independent settlement.
- No storage of card PAN or CVV.
- No browser redirect treated as proof of payment.
- No public merchant self-registration in the initial release.
- No automatic provider failover that can create duplicate payment attempts.

## Technology stack

- pnpm workspaces + Turborepo
- NestJS + TypeScript API (modular monolith)
- Next.js + React dashboard
- PostgreSQL + Prisma
- Redis (rate limiting/cache) and BullMQ for asynchronous jobs as introduced
- Docker Compose for local infrastructure

## Prerequisites

- Node.js 22 or newer
- pnpm 10 or newer
- Docker Engine and Docker Compose

## Quick start

For the full VS Code Codespaces workflow, including commands that need to be repeated between sessions, see [Development Workflow](docs/DEVELOPMENT_WORKFLOW.md).

1. Create a local environment file only if one does not already exist:
   ```bash
   cp .env.example .env
   ```
2. Install dependencies in a fresh workspace or after dependency changes:
   ```bash
   pnpm install
   ```
3. Start local infrastructure:
   ```bash
   docker compose up -d postgres redis
   ```
4. Generate Prisma Client and apply the local development migrations:
   ```bash
   pnpm db:generate
   pnpm db:migrate
   ```
5. Start the API and dashboard when they are not already running:
   ```bash
   pnpm dev
   ```

Expected local endpoints:
- API health: http://localhost:3001/api/v1/health
- Dashboard: http://localhost:3000

In Codespaces, use the forwarded application URLs from the Ports panel. Do not publicly forward PostgreSQL or Redis ports.

## Workspace commands

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Start workspace development apps |
| `pnpm build` | Build workspace apps |
| `pnpm typecheck` | Type-check workspace packages that define the script |
| `pnpm test` | Run API (node:test) and dashboard (Vitest) unit/integration tests |
| `pnpm db:generate` | Generate Prisma Client |
| `pnpm db:migrate` | Apply local development migrations |
| `pnpm db:studio` | Open Prisma Studio |

## Architecture and security invariants

- Use a modular monolith; do not split into microservices without a demonstrated need.
- All API routes are versioned under `/api/v1`.
- Enforce tenant isolation on the server. Derive merchant scope from the authenticated principal, never from a client-supplied merchant ID.
- Super Admin provisioning is controlled; public self-registration is out of scope.
- Store money as integer minor units and include currency explicitly. Never use floating-point arithmetic for money.
- Never store raw API secrets, provider credentials, card PAN, or CVV in plaintext.
- Hash API keys and refresh tokens at rest; encrypt provider credentials using a managed application encryption key.
- Authenticate provider webhooks, validate their signatures according to provider specifications, and process events idempotently.
- Browser redirects and client-side payment status are not proof of settlement. Provider notifications and server-to-server verification are authoritative.
- Persist a payment attempt before calling a provider. Treat ambiguous timeouts as unknown/pending and reconcile before retrying; do not blindly create another attempt.
- Keep financial events/audit records append-only where required; never silently rewrite payment history.
- Separate sandbox and live credentials/configuration. Never use live credentials in local development.
- Do not claim regulatory approval or a licensing exemption. Obtain Indonesian legal/regulatory review and provider approval before production operations.

## Project documentation

- [Frontend Product Requirements Document](docs/PRD_FRONTEND.md)
- [Implementation Blueprint](docs/IMPLEMENTATION_BLUEPRINT.md)
- [Phase 0 Coding Order](docs/PHASE_0_CODING_ORDER.md)
- [Development Workflow](docs/DEVELOPMENT_WORKFLOW.md)
- [Authentication and Session Security](docs/AUTH_SECURITY.md)
- [Frontend ↔ Backend Gaps](docs/FRONTEND_BACKEND_GAPS.md)
- [Changelog](docs/CHANGELOG.md)
- [AI Collaborator Handoff](docs/AI_HANDOFF.md)

## Development status

The README is an orientation document, not a release certification. Check the active branch, working tree, migration status, and actual test output before assuming a feature is complete. Record tests as **passed**, **failed**, or **not run**; never infer runtime correctness from a successful build alone.

No live payment credentials or production data should be committed. Keep `.env` untracked, use secret management for shared environments, and rotate any credential that has been exposed.


## Initial release target: Melval Labskin pilot

The first release is a **limited pilot for Melval Labskin**, not a general multi-merchant public launch. The architecture remains multi-tenant, but initial operational scope, rollout, and acceptance testing are limited to the pilot merchant and authorized platform administrators.

- **First provider:** Midtrans only, starting in Sandbox. Enable production only after provider account/product activation, credential handling, webhook verification, reconciliation, and operational readiness are confirmed.
- **Later provider:** Xendit is explicitly deferred until after the pilot. Do not implement or expose Xendit configuration, UI, adapter, or acceptance criteria as a launch blocker.
- **Frontend focus:** secure login, Super Admin merchant provisioning, the Melval Labskin merchant workspace, transaction list/detail, payment status visibility, and API key management only when its backend contract is ready.
- **Provider credentials:** provision and manage through a controlled backend/admin workflow. Do not ask Claude to build a generic provider credential manager for the pilot unless explicitly approved.
- **No public onboarding:** no self-registration or multi-merchant signup funnel.
- **No feature expansion:** advanced analytics, report builder, refunds, manual status changes, automated failover, and Xendit are deferred unless a verified pilot requirement makes one essential.

The MVP is accepted based on a working, auditable Midtrans payment lifecycle for the pilot—not on the number of dashboard screens or the presence of placeholder integrations.
