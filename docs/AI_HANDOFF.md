# AI Collaborator Handoff

Use this file as the shared starting point when continuing work with ChatGPT, Claude Code, Perplexity, or another coding assistant.

## Project

- Repository: https://github.com/NocIcoN/universal-payment-platform
- Product: multi-tenant payment orchestration platform.
- Pilot merchant: Melval Labskin.
- Initial providers: Midtrans and Xendit, sandbox-first.
- Stack: NestJS, Next.js, PostgreSQL, Prisma, Redis, pnpm/Turborepo.
- Dashboard roles: Super Admin and Merchant.

## Locked architecture

- Modular monolith, not microservices.
- Merchant provisioning in Phase 1 is Super Admin only; public self-registration is out of scope.
- One merchant may have multiple users. Super Admin users are not associated with a merchant.
- Never trust browser redirects as proof of payment; authenticate and idempotently process provider webhooks.
- Store money as integer minor units. Never store card PAN/CVV.
- No wallet, stored balance, fund custody, or independent settlement in MVP.

## Phase 1A implementation on phase-1/merchant-management

- Prisma schema adds User, UserRole, ApiKeyEnvironment, and merchant business profile fields.
- NestJS PrismaModule/PrismaService added.
- Merchant API supports create, paginated list/search, detail, profile update, and status update.
- DTO validation and duplicate-slug/not-found handling included.
- Merchant routes are protected by temporary SUPER_ADMIN_BOOTSTRAP_TOKEN via x-super-admin-token. This is not final dashboard authentication; never expose the token to browser JavaScript. Replace with session-based authentication and role authorization before dashboard use or production.
- Prisma migration, generated client, typecheck, build, and runtime checks are pending Codespaces execution.

## Verify in Codespaces

1. Check branch phase-1/merchant-management and clean working tree.
2. Ensure .env exists; set a private random SUPER_ADMIN_BOOTSTRAP_TOKEN of at least 32 characters.
3. Run pnpm install if dependencies/lockfile need syncing.
4. Start PostgreSQL/Redis and run pnpm db:generate.
5. Review migration SQL, then run pnpm db:migrate against the local development database.
6. Run pnpm typecheck, pnpm build, and pnpm dev.
7. Test that merchant endpoints reject missing/invalid bootstrap tokens and work with the valid token.

## Collaboration rules

- Inspect branch and working tree before editing; never overwrite uncommitted user changes.
- Use focused commits; update CHANGELOG and this handoff when project state changes.
- Record exact test results and distinguish passed, failed, and not run.
- Never commit .env, credentials, bootstrap tokens, private keys, or production data.
- Do not enable live payments without security, legal/regulatory, provider approval, webhook, reconciliation, and operational review.

## Next steps

- Verify Phase 1A in Codespaces and fix any compiler/runtime issues.
- Add tests for CRUD, pagination, validation, duplicate slug, and bootstrap guard.
- Implement real user authentication, sessions, Super Admin role authorization, and audit logging.
- Integrate merchant administration with the dashboard only after session auth is implemented.
