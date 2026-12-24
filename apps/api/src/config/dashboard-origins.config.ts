import { ConfigService } from "@nestjs/config";

const DEV_DEFAULT_ORIGIN = "http://localhost:3000";

/**
 * Returns the exact browser origins allowed to call the auth endpoints with
 * credentials. DASHBOARD_ORIGIN may hold several comma-separated origins.
 *
 * Wildcards, paths, and non-HTTP(S) schemes are rejected at startup so a
 * misconfiguration fails closed instead of silently widening CORS or CSRF
 * checks. In production the variable is mandatory.
 */
export function getDashboardOrigins(configService: ConfigService): string[] {
  const raw = configService.get<string>("DASHBOARD_ORIGIN")?.trim();
  const isProduction = configService.get<string>("NODE_ENV") === "production";

  if (!raw) {
    if (isProduction) {
      throw new Error("DASHBOARD_ORIGIN must be set in production.");
    }
    return [DEV_DEFAULT_ORIGIN];
  }

  const origins = raw
    .split(",")
    .map((value) => value.trim())
    .filter((value) => value.length > 0)
    .map((value) => {
      if (value.includes("*")) {
        throw new Error("DASHBOARD_ORIGIN must not contain wildcards.");
      }

      let parsed: URL;
      try {
        parsed = new URL(value);
      } catch {
        throw new Error(`DASHBOARD_ORIGIN contains an invalid origin: ${value}`);
      }

      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        throw new Error("DASHBOARD_ORIGIN origins must use http or https.");
      }

      if (parsed.origin !== value.replace(/\/$/, "")) {
        throw new Error(
          `DASHBOARD_ORIGIN must be a bare origin (scheme, host, optional port): ${value}`,
        );
      }

      if (isProduction && parsed.protocol !== "https:") {
        throw new Error("DASHBOARD_ORIGIN must use https in production.");
      }

      return parsed.origin;
    });

  if (origins.length === 0) {
    throw new Error("DASHBOARD_ORIGIN must contain at least one origin.");
  }

  return Array.from(new Set(origins));
}
