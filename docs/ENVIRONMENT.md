# Environment management

- `.env.example` is documentation and contains placeholders only.
- `.env` is local-only and must never be committed.
- Development, staging, and production must have separate credentials and encryption keys.
- Production secrets should be injected by the deployment environment or a secret manager.
- Rotate any secret that has ever been committed or shared.
- Do not use `NEXT_PUBLIC_` for secret values; those variables are exposed to browser code.
