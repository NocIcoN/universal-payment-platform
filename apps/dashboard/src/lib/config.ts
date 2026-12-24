/**
 * Base URL of the UPP API, for example http://localhost:3001/api/v1.
 *
 * Read lazily so a missing value surfaces as a clear runtime error in
 * production instead of failing the build, and never fall back to a guessed
 * address outside development. NEXT_PUBLIC_* values are visible to the browser:
 * only ever put non-secret values here.
 */
export function getApiBaseUrl(): string {
  const value = process.env.NEXT_PUBLIC_API_BASE_URL?.trim();

  if (value) {
    return value.replace(/\/+$/, "");
  }

  if (process.env.NODE_ENV !== "production") {
    return "http://localhost:3001/api/v1";
  }

  throw new Error("NEXT_PUBLIC_API_BASE_URL is not configured.");
}
