import { ConfigService } from "@nestjs/config";

export type CookieSameSite = "strict" | "lax" | "none";

export interface AuthCookieConfig {
  name: string;
  path: string;
  secure: boolean;
  sameSite: CookieSameSite;
  domain?: string;
}

export const REFRESH_COOKIE_NAME = "upp_refresh";

/**
 * Scoped to the auth routes only, so the browser never attaches the refresh
 * cookie to merchant or future payment requests. Keep in sync with the global
 * prefix configured in main.ts.
 */
export const REFRESH_COOKIE_PATH = "/api/v1/auth";

const DOMAIN_PATTERN =
  /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;

function readBoolean(
  value: string | undefined,
  fallback: boolean,
  variable: string,
): boolean {
  if (value === undefined || value.trim() === "") {
    return fallback;
  }

  const normalized = value.trim().toLowerCase();
  if (normalized === "true") return true;
  if (normalized === "false") return false;

  throw new Error(`${variable} must be "true" or "false".`);
}

/**
 * Cookie attributes come from the environment because the correct SameSite
 * value depends on how the dashboard and API are deployed:
 *
 * - Same site (for example app.example.com and api.example.com, or localhost
 *   on different ports): "strict" is the safest choice and is the default.
 * - Different registrable domains: only "none" works, and it requires Secure.
 *   Choose it deliberately; it widens the CSRF surface that the origin and
 *   header checks then have to cover.
 */
export function getAuthCookieConfig(
  configService: ConfigService,
): AuthCookieConfig {
  const isProduction = configService.get<string>("NODE_ENV") === "production";

  const secure = readBoolean(
    configService.get<string>("AUTH_COOKIE_SECURE"),
    isProduction,
    "AUTH_COOKIE_SECURE",
  );

  const sameSiteRaw = (
    configService.get<string>("AUTH_COOKIE_SAMESITE") ?? "strict"
  )
    .trim()
    .toLowerCase();

  if (!["strict", "lax", "none"].includes(sameSiteRaw)) {
    throw new Error('AUTH_COOKIE_SAMESITE must be "strict", "lax", or "none".');
  }

  const sameSite = sameSiteRaw as CookieSameSite;

  if (isProduction && !secure) {
    throw new Error("AUTH_COOKIE_SECURE must be true in production.");
  }

  if (sameSite === "none" && !secure) {
    throw new Error('AUTH_COOKIE_SAMESITE="none" requires a Secure cookie.');
  }

  const domain = configService.get<string>("AUTH_COOKIE_DOMAIN")?.trim();
  if (domain && !DOMAIN_PATTERN.test(domain)) {
    throw new Error("AUTH_COOKIE_DOMAIN must be a valid host name.");
  }

  return {
    name: REFRESH_COOKIE_NAME,
    path: REFRESH_COOKIE_PATH,
    secure,
    sameSite,
    ...(domain ? { domain } : {}),
  };
}
