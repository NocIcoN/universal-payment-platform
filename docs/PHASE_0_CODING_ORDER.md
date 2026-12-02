# Phase 0 Coding Order

This sequence describes the initial implementation and verification of the Phase 0 scaffold. For the repeatable Codespaces session routine, see [Development Workflow](DEVELOPMENT_WORKFLOW.md).

## Step 1 — Toolchain
Use Node.js 22 LTS, pnpm 10, Git, Docker Engine and Docker Compose. Verify versions:

```bash
node --version
pnpm --version
docker --version
docker compose version
```

## Step 2 — Workspace and dependencies
The monorepo scaffold already exists. From the repository root, install dependencies:

```bash
pnpm install
```

Do this on a fresh workspace and after dependency manifest changes. Commit the generated `pnpm-lock.yaml` after verifying the install.

## Step 3 — Environment
Create a local environment file only if one does not already exist:

```bash
cp .env.example .env
```

Never commit `.env`. Use Codespaces Secrets for sensitive values when needed. The checked-in example values are development placeholders, not production credentials.

## Step 4 — API skeleton
NestJS app has global config, versioned route prefix, validation pipe, and health endpoint. Verify `/api/v1/health` after startup.

## Step 5 — Dashboard skeleton
Next.js app and placeholder landing page exist. Super Admin and Merchant routes and authentication are future work.

## Step 6 — Data infrastructure
Start PostgreSQL and Redis using Docker Compose. Check first:

```bash
docker compose ps
```

If either service is stopped:

```bash
docker compose up -d postgres redis
```

Generate Prisma Client after initial setup or schema/dependency changes:

```bash
pnpm db:generate
```

Apply the initial migration to a new development database, and apply later migrations when they are created:

```bash
pnpm db:migrate
```

## Step 7 — Run and verify
Start the API and dashboard:

```bash
pnpm dev
```

Expected local endpoints:
- API health: `http://localhost:3001/api/v1/health`
- Dashboard: `http://localhost:3000`

In Codespaces, use the Ports tab to open the forwarded application ports. Do not expose PostgreSQL or Redis ports publicly.

## Step 8 — Quality gates
Still to be implemented: formatting/linting, complete typecheck coverage, unit-test baseline, CI workflow, dependency scanning, and secret scanning. The root package currently does not define a `lint` script; do not run `pnpm lint` until that tooling is added.

## Step 9 — Documentation
Keep local setup, environment variables, architecture boundaries, migration process, and production deployment checklist current. Update `docs/CHANGELOG.md` for notable changes and `docs/AI_HANDOFF.md` when project state or next steps change.

## Do not implement in Phase 0
- Live payment processing
- Real provider credentials
- Public merchant self-signup
- Automatic provider failover
- Wallet, stored balance, or fund custody
- Production webhook delivery
