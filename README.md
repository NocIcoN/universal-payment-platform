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
1. Copy `.env.example` to `.env`.
2. Run `pnpm install`.
3. Run `docker compose up -d postgres redis`.
4. Run `pnpm db:generate`.
5. Run `pnpm db:migrate`.
6. Run `pnpm dev`.

API: http://localhost:3001/api/v1/health  
Dashboard: http://localhost:3000

## Important
This is a development scaffold, not a production-ready payment system. Do not add live provider credentials until security, webhook verification, tenant isolation, and operational controls are implemented and reviewed.

## Workspace commands
- `pnpm dev`: start API and dashboard
- `pnpm build`: build workspace apps
- `pnpm lint`: lint workspace
- `pnpm db:generate`: generate Prisma client
- `pnpm db:migrate`: run local development migration
- `pnpm db:studio`: open Prisma Studio

## Project conventions
- All API routes are versioned under `/api/v1`.
- All business records must be tenant-scoped.
- Store money as integer minor units; never use floating point.
- Never store raw API secrets or provider credentials in plaintext.
- Provider callbacks must be authenticated and idempotently processed.
