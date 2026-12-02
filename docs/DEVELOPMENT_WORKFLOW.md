# Development Workflow — VS Code Codespaces

This guide is for developing Universal Payment Platform from multiple computers using the same GitHub repository and Codespace.

## 1. Open the workspace

1. Open the repository in GitHub Codespaces.
2. Open the integrated terminal at the repository root (the directory containing the root `package.json`).
3. Check the toolchain:

```bash
node --version
pnpm --version
docker --version
docker compose version
```

The root project expects Node.js 22 or newer and pnpm 10 or newer. Use the same major toolchain versions across collaborators.

## 2. Prepare environment variables

Run this once per fresh workspace if the local environment file does not exist:

```bash
cp .env.example .env
```

Do not overwrite an existing `.env` blindly: it may contain local settings. Keep `.env` untracked; the repository's `.gitignore` excludes it. Never commit provider credentials, encryption keys, signing secrets, or production passwords.

For shared or sensitive Codespaces values, use GitHub Codespaces Secrets and inject them into the environment as appropriate. The checked-in `.env.example` contains development placeholders only.

## 3. Install dependencies

```bash
pnpm install
```

Run this on a fresh Codespace, after dependency manifests change, or if dependencies are missing. It is not required every time an existing Codespace is reopened.

Commit the generated `pnpm-lock.yaml` after the first successful install so all collaborators can reproduce the dependency tree. After a lockfile exists, CI and clean installs should use `pnpm install --frozen-lockfile`.

## 4. Start infrastructure

Check whether services are already running:

```bash
docker compose ps
```

Start or recreate the services when they are stopped:

```bash
docker compose up -d postgres redis
```

This command is safe to run more than once. Inspect health and logs if necessary:

```bash
docker compose ps
docker compose logs --tail=100 postgres redis
```

The Compose file binds database ports to localhost. Do not make PostgreSQL or Redis ports public in Codespaces or on a VPS.

## 5. Generate Prisma Client and migrate

Generate the client after installing dependencies or changing the Prisma schema:

```bash
pnpm db:generate
```

Apply the initial migration once for a new database, and apply a new migration whenever a schema change introduces one:

```bash
pnpm db:migrate
```

Do not run `prisma migrate dev` as a production deployment procedure. Production migrations need a reviewed deployment workflow.

## 6. Run the application

```bash
pnpm dev
```

This starts the API and dashboard through Turborepo. Keep this terminal session running while developing.

Expected local endpoints:
- API health: `http://localhost:3001/api/v1/health`
- Dashboard: `http://localhost:3000`

In Codespaces, open the **Ports** tab and use the forwarded URLs. Keep the API and dashboard ports private unless there is a deliberate reason to share them. Do not forward database or Redis ports publicly.

## 7. What to repeat when returning to a Codespace

| Action | When |
| --- | --- |
| `cp .env.example .env` | Only if `.env` is absent in this workspace |
| `pnpm install` | Fresh workspace or dependency manifest/lockfile changed |
| `docker compose up -d postgres redis` | Whenever Compose services are not running |
| `pnpm db:generate` | Prisma schema or Prisma dependency changed |
| `pnpm db:migrate` | New migration needs to be applied to this database |
| `pnpm dev` | Each development session when app processes are not running |

Codespace persistence and container lifecycle can vary. Check services rather than assuming they remained active.

## 8. Stop services safely

Stop application processes with Ctrl+C in the terminal running `pnpm dev`.

Stop containers without deleting database data:

```bash
docker compose down
```

Do not use `docker compose down -v` unless you intentionally want to delete the local PostgreSQL and Redis volumes and understand that local database data will be lost.

## 9. Phase 0 verification checklist

- [ ] Node.js and pnpm versions satisfy the root engines.
- [ ] `.env` exists locally and is not tracked by Git.
- [ ] `pnpm install` completes and `pnpm-lock.yaml` is committed.
- [ ] PostgreSQL and Redis report healthy in `docker compose ps`.
- [ ] `pnpm db:generate` completes.
- [ ] `pnpm db:migrate` completes against the intended development database.
- [ ] API health endpoint responds.
- [ ] Dashboard loads.
- [ ] Codespaces forwards only the application ports needed for development.
- [ ] No live payment credentials are configured in this Phase 0 scaffold.

## Known limitation

Repository inspection alone cannot prove that a Codespace runtime is healthy. Mark the checklist only after running the commands and checking the endpoints in the actual Codespace.
