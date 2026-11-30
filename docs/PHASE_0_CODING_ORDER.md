# Phase 0 Coding Order

## Step 1 — Toolchain
Install Node.js 22 LTS, pnpm 10, Git, Docker Engine and Docker Compose. Verify versions.

## Step 2 — Workspace
Create the root package, `pnpm-workspace.yaml`, `turbo.json`, and base TypeScript config. Run `pnpm install`.

## Step 3 — API skeleton
Create NestJS app, global config, versioned route prefix, validation pipe, and health endpoint. Verify `/api/v1/health`.

## Step 4 — Dashboard skeleton
Create Next.js app and placeholder landing page. Keep Super Admin and Merchant routes separate when authentication is introduced.

## Step 5 — Data infrastructure
Create PostgreSQL and Redis services in Compose. Add Prisma schema for Merchant and ApiKey. Generate client and create the first migration.

## Step 6 — Connectivity
Add database and Redis readiness checks. Keep liveness separate from readiness; do not leak credentials or infrastructure details in public health output.

## Step 7 — Quality gates
Add formatting/linting, typecheck, unit-test baseline, CI workflow, dependency scanning, and secret scanning.

## Step 8 — Documentation
Document local setup, environment variables, architecture boundaries, migration process, and production deployment checklist.

## Do not implement in Phase 0
- Live payment processing
- Real provider credentials
- Public merchant self-signup
- Automatic provider failover
- Wallet, stored balance, or fund custody
- Production webhook delivery
