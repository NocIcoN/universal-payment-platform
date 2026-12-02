# Changelog

Notable project changes are recorded here in reverse chronological order.

## 2026-12-02 — Codespaces workflow documentation

- Added `docs/DEVELOPMENT_WORKFLOW.md` with repeatable setup and session-start guidance for VS Code Codespaces.
- Added guidance for local `.env` creation, dependency installation, Docker service checks, Prisma generation/migrations, app startup, and safe shutdown.
- Documented that `pnpm install` is not required on every session and that a generated `pnpm-lock.yaml` should be committed after the first successful install.
- Clarified that repository inspection is not equivalent to a successful runtime test.
- Reviewed the current root scripts and removed the inaccurate README reference to `pnpm lint`; no root lint script is currently defined.
- No application runtime code or payment processing behavior changed in this documentation update.
