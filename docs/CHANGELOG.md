# Changelog

Notable project changes are recorded here in reverse chronological order.

## 2026-12-02 — Phase 1A Merchant Management foundation

- Extended Prisma with User, UserRole, ApiKeyEnvironment, and merchant business profile fields while preserving existing merchant IDs and relations.
- Added a global Prisma module/service to the NestJS API.
- Added Super Admin bootstrap-token protected merchant endpoints for create, list, detail, profile update, and status update.
- Added DTO validation, pagination, search, duplicate-slug conflict handling, and not-found handling.
- Added SUPER_ADMIN_BOOTSTRAP_TOKEN to .env.example. This is a temporary provisioning gate, not final dashboard authentication; it fails closed if unset or shorter than 32 characters.
- Migration, Prisma Client generation, typecheck, build, and runtime API tests remain pending Codespaces verification.
- No payment processing, provider integration, or dashboard authentication was introduced.

## 2026-12-02 — Codespaces workflow documentation

- Added repeatable Codespaces setup and session-start guidance.
- Documented environment setup, dependency installation, Docker services, Prisma generation/migrations, app startup, and safe shutdown.
- Clarified that repository inspection is not equivalent to runtime testing.
- No payment processing behavior changed in this documentation update.
