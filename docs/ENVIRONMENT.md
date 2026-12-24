# Environment management

- `.env.example` is documentation and contains placeholders only.
- `.env` is local-only and must never be committed.
- Development, staging, and production must have separate credentials and encryption keys.
- Production secrets should be injected by the deployment environment or a secret manager.
- Rotate any secret that has ever been committed or shared.
- Do not use `NEXT_PUBLIC_` for secret values; those variables are exposed to browser code.

## Authentication variables

| Variable | Used by | Notes |
| --- | --- | --- |
| `JWT_ACCESS_SECRET` | API | At least 32 characters, never the example placeholder. |
| `DASHBOARD_ORIGIN` | API | Exact browser origin(s) allowed to call the API with credentials, comma-separated, bare origins only (no path, no `*`). Required in production and must be `https`. Also the allow-list for the CSRF origin check. |
| `AUTH_COOKIE_SECURE` | API | Defaults to `true` in production and `false` otherwise. Production refuses `false`. |
| `AUTH_COOKIE_SAMESITE` | API | `strict` (default), `lax`, or `none`. `none` requires `AUTH_COOKIE_SECURE=true`; use it only if the dashboard and API are on different registrable domains. |
| `AUTH_COOKIE_DOMAIN` | API | Optional. Leave unset unless the cookie must be shared across subdomains. |
| `NEXT_PUBLIC_API_BASE_URL` | Dashboard | Public API URL. **Inlined at build time**: set it for `pnpm build`, not only for `pnpm start`. It also sets the `connect-src` entry in the dashboard's Content-Security-Policy. |

The API refuses to start when these are unsafe (for example an insecure cookie in production), instead of failing on the first login.
