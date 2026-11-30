# Implementation Blueprint — Phase 0

## Locked decisions
- Hosting: VPS + Docker
- Repository: pnpm monorepo + Turborepo
- Dashboard: Super Admin + Merchant Dashboard
- Backend: NestJS modular monolith
- Database: PostgreSQL + Prisma
- Queue/cache: Redis + BullMQ (BullMQ is introduced in Phase 1)
- Pilot merchant: Melval Labskin
- Providers: Midtrans and Xendit (sandbox first)

## Architecture boundaries
1. `apps/api`: HTTP/API composition and transport concerns.
2. `apps/dashboard`: UI only; business authorization remains server-side.
3. `apps/worker`: asynchronous jobs; introduced as an executable app in Phase 1.
4. `packages/database`: Prisma schema and shared database client.
5. `packages/payment-core`: provider-independent payment domain (Phase 1).
6. `packages/provider-*`: provider adapters (Phase 2).
7. `integrations/*`: platform-specific connectors, not payment business logic.

## Phase 0 exit criteria
- [ ] Node/pnpm versions meet root engines.
- [ ] `pnpm install` completes.
- [ ] PostgreSQL and Redis healthy via Compose.
- [ ] Prisma client generates.
- [ ] Initial migration succeeds.
- [ ] API responds on `/api/v1/health`.
- [ ] Dashboard responds on port 3000.
- [ ] No secrets are committed.
- [ ] README setup works on a clean machine.

## Local setup
```bash
cp .env.example .env
pnpm install
docker compose up -d postgres redis
pnpm db:generate
pnpm db:migrate
pnpm dev
```

## Production principles
- Do not expose database or Redis ports publicly.
- Use SSH keys, firewall allowlists, non-root containers, and automated security updates.
- Terminate TLS at a maintained reverse proxy.
- Use separate production secrets and managed/off-host backups.
- Do not deploy with sample passwords or `.env.example` values.
- Add health/readiness probes, metrics, alerting, log retention, and tested restore procedures before live payments.
