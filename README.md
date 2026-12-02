# Universal Payment Platform

Multi-tenant payment orchestration platform. Initial pilot merchant: Melval Labskin.

## Phase 0 stack
- pnpm workspaces + Turborepo
- NestJS API
- Next.js dashboard
- PostgreSQL + Prisma
- Redis
- Docker Compose

## Prerequisites
- Node.js 22 LTS
- pnpm 10
- Docker Engine + Docker Compose

## Quick start
For the full VS Code Codespaces workflow, including which commands need to be repeated between sessions, see [Development Workflow](docs/DEVELOPMENT_WORKFLOW.md).

1. If `.env` does not exist, copy `.env.example` to `.env`.
2. Run `pnpm install` in a fresh workspace or after dependency changes.
3. Check services with `docker compose ps`; start them if needed using `docker compose up -d postgres redis`.
4. Run `pnpm db:generate` after Prisma schema/dependency changes or first setup.
5. Run `pnpm db:migrate` when a new migration needs applying.
6. Run `pnpm dev` for each development session when the apps are not already running.

API: http://localhost:3001/api/v1/health  
Dashboard: http://localhost:3000

## Important
This is a development scaffold, not a production-ready payment system. Do not add live provider credentials until security, webhook verification, tenant isolation, and operational controls are implemented and reviewed.

## Workspace commands
- `pnpm dev`: start API and dashboard
- `pnpm build`: build workspace apps
- `pnpm typecheck`: typecheck workspace packages that define the script
- `pnpm db:generate`: generate Prisma client
- `pnpm db:migrate`: run local development migration
- `pnpm db:studio`: open Prisma Studio

## Project documentation
- [Implementation Blueprint](docs/IMPLEMENTATION_BLUEPRINT.md)
- [Phase 0 Coding Order](docs/PHASE_0_CODING_ORDER.md)
- [Development Workflow](docs/DEVELOPMENT_WORKFLOW.md)
- [Changelog](docs/CHANGELOG.md)
- [AI Collaborator Handoff](docs/AI_HANDOFF.md)

## Project conventions
- All API routes are versioned under `/api/v1`.
- All business records must be tenant-scoped.
- Store money as integer minor units; never use floating point.
- Never store raw API secrets or provider credentials in plaintext.
- Provider callbacks must be authenticated and idempotently processed.
