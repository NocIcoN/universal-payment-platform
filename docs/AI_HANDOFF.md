# AI Collaborator Handoff

Use this file as the shared starting point when continuing work with ChatGPT, Claude Code, Perplexity, or another coding assistant.

## Project

- Repository: https://github.com/NocIcoN/universal-payment-platform
- Product: multi-tenant payment orchestration platform with a merchant-facing API and dashboards.
- Pilot merchant: Melval Labskin.
- Initial payment providers: Midtrans and Xendit, sandbox-first.
- Hosting target: VPS + Docker.
- Repository structure: pnpm monorepo with Turborepo.
- Dashboard scope: Super Admin and Merchant Dashboard.

## Locked architecture decisions

- Start as a modular monolith, not microservices.
- NestJS + TypeScript API.
- Next.js dashboard.
- PostgreSQL + Prisma.
- Redis; BullMQ is planned for the asynchronous worker phase.
- Provider adapters must isolate provider-specific behavior from the payment core.
- Wix is the first pilot integration; WordPress/WooCommerce and general REST API/SDK integrations follow.
- Do not build wallet, stored balance, fund custody, or independent settlement in the MVP.
- Never treat a browser redirect as proof of payment. Provider webhooks must be authenticated, persisted, and processed idempotently.
- Store money as integer minor units, not floating point. Never store card PAN/CVV.

## Current repository state (reviewed 2026-12-02)

Phase 0 scaffold includes:
- Root pnpm workspace and Turborepo configuration.
- NestJS API skeleton with global `/api/v1` prefix and health endpoint.
- Next.js dashboard skeleton.
- Docker Compose services for PostgreSQL 17 and Redis 7.
- Prisma schema currently containing `Merchant` and `ApiKey`.
- `.env.example` for local development placeholders.
- Phase 0 blueprint and coding order documentation.

Important gaps to verify or address:
- No `pnpm-lock.yaml` was present during repository review; run `pnpm install`, test it, and commit the generated lockfile.
- Root `package.json` currently has no `lint` script; do not document or invoke `pnpm lint` until lint tooling is configured.
- The repository has not been runtime-tested by this review. Do not claim API, dashboard, database, or migration startup succeeded until tested in Codespaces.
- The dashboard is a placeholder, not yet authenticated Super Admin or Merchant functionality.
- Prisma schema is only an initial scaffold; payment-domain tables are not implemented yet.

## Development startup

Follow `docs/DEVELOPMENT_WORKFLOW.md`. Short version:

```bash
# only if .env does not exist in this workspace
cp .env.example .env

# fresh workspace or dependency changes
pnpm install

# check first; start if stopped
docker compose ps
docker compose up -d postgres redis

# after schema/dependency changes, or first setup as appropriate
pnpm db:generate
pnpm db:migrate

# each development session
pnpm dev
```

Expected endpoints:
- API: `http://localhost:3001/api/v1/health`
- Dashboard: `http://localhost:3000`

## Collaboration rules

1. Inspect the current branch and working tree before editing.
2. Do not overwrite the user's uncommitted changes.
3. Make changes in a focused branch and use clear commit messages.
4. After every code/configuration change, update the relevant documentation and this handoff file if project state or next steps changed.
5. Update `docs/CHANGELOG.md` for notable changes.
6. Run relevant checks and record exact results. Clearly distinguish passed, failed, and not run.
7. Never commit `.env`, credentials, provider secrets, private keys, or production data.
8. Do not add live Midtrans/Xendit credentials during Phase 0.
9. Do not deploy or enable real payments without security, legal/regulatory, provider approval, webhook, reconciliation, and operational review.

## Recommended next work

1. Open the Codespace and complete the Phase 0 verification checklist in `docs/DEVELOPMENT_WORKFLOW.md`.
2. Commit the generated `pnpm-lock.yaml` after confirming dependency installation succeeds.
3. Fix any install, Prisma environment-loading, migration, API startup, or dashboard startup errors found during the actual run.
4. Add CI, formatting/linting, and baseline tests.
5. Only then proceed to Phase 1 payment-core domain design and tenant-scoped data models.
