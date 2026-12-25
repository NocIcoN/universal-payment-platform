import { getApiBaseUrl } from "@/lib/config";
import { ApiError, errorFromResponse, networkError } from "./errors";
import { emitSessionExpired } from "./session-events";
import {
  clearAccessToken,
  getAccessToken,
  setAccessToken,
} from "./token-store";
import type { TokenResponse } from "./types";

/** Contract with the API's CSRF guard: every credentialed POST sends this. */
export const CSRF_HEADER = { "X-Requested-With": "upp-dashboard" } as const;

const REFRESH_LOCK_NAME = "upp-auth-refresh";

export interface RequestOptions {
  method?: "GET" | "POST" | "PATCH";
  /** Reuse the same key when retrying the same payment creation. */
  idempotencyKey?: string;
  body?: unknown;
  query?: Record<string, string | number | undefined | null>;
  signal?: AbortSignal;
  /** Attach the bearer token and refresh once on 401. Defaults to true. */
  authenticated?: boolean;
  /**
   * Send cookies. Only the three /auth routes use the refresh cookie; every
   * other request is authorised by the bearer token alone.
   */
  withCookies?: boolean;
}

function buildUrl(path: string, query: RequestOptions["query"]): string {
  const url = `${getApiBaseUrl()}${path}`;

  if (!query) return url;

  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      params.set(key, String(value));
    }
  }

  const serialized = params.toString();
  return serialized ? `${url}?${serialized}` : url;
}

async function send(path: string, options: RequestOptions): Promise<Response> {
  const headers: Record<string, string> = { Accept: "application/json" };

  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  if (options.idempotencyKey !== undefined) {
    headers["Idempotency-Key"] = options.idempotencyKey;
  }

  if (options.withCookies) {
    Object.assign(headers, CSRF_HEADER);
  }

  if (options.authenticated !== false) {
    const token = getAccessToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  try {
    return await fetch(buildUrl(path, options.query), {
      method: options.method ?? "GET",
      headers,
      body:
        options.body === undefined ? undefined : JSON.stringify(options.body),
      credentials: options.withCookies ? "include" : "omit",
      cache: "no-store",
      signal: options.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error;
    }
    throw networkError();
  }
}

async function readJson<T>(response: Response): Promise<T> {
  if (response.status === 204) return undefined as T;

  try {
    return (await response.json()) as T;
  } catch {
    throw new ApiError({
      status: response.status,
      kind: "unknown",
      message: "The server returned an unreadable response.",
    });
  }
}

/**
 * Exchanges the HttpOnly refresh cookie for a new access token.
 *
 * Refresh tokens rotate and reuse revokes the whole session, so two refreshes
 * must never run with the same cookie:
 * - callers in this tab share one in-flight request, and
 * - a Web Lock serialises refreshes across tabs, so a second tab sends the
 *   already-rotated cookie instead of replaying the old one.
 */
let inflightRefresh: Promise<void> | null = null;

async function performRefresh(): Promise<void> {
  const response = await send("/auth/refresh", {
    method: "POST",
    authenticated: false,
    withCookies: true,
  });

  if (!response.ok) {
    clearAccessToken();
    throw await errorFromResponse(response);
  }

  const body = await readJson<TokenResponse>(response);

  if (typeof body?.accessToken !== "string" || body.accessToken.length === 0) {
    clearAccessToken();
    throw new ApiError({
      status: response.status,
      kind: "unknown",
      message: "The server returned an unreadable response.",
    });
  }

  setAccessToken(body.accessToken);
}

export function refreshSession(): Promise<void> {
  if (inflightRefresh) {
    return inflightRefresh;
  }

  const locks = typeof navigator !== "undefined" ? navigator.locks : undefined;

  const pending: Promise<void> = (async () => {
    if (locks) {
      await locks.request(REFRESH_LOCK_NAME, () => performRefresh());
    } else {
      await performRefresh();
    }
  })().finally(() => {
    inflightRefresh = null;
  });

  inflightRefresh = pending;
  return pending;
}

/**
 * Typed request helper used by every API module.
 *
 * On a 401 from an authenticated request it refreshes the session once and
 * retries the original request once. It never loops: the retry is not retried,
 * and the refresh request itself never triggers another refresh.
 */
export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const tokenUsed = getAccessToken();
  let response = await send(path, options);

  if (response.status === 401 && options.authenticated !== false) {
    // If another request already replaced the token while this one was in
    // flight, the 401 was about the old token: retry with the new one rather
    // than rotating the refresh token again.
    if (getAccessToken() === tokenUsed) {
      try {
        await refreshSession();
      } catch (refreshError) {
        if (
          refreshError instanceof ApiError &&
          refreshError.kind === "unauthorized"
        ) {
          emitSessionExpired();
        }
        throw refreshError;
      }
    }

    response = await send(path, options);

    if (response.status === 401) {
      clearAccessToken();
      emitSessionExpired();
    }
  }

  if (!response.ok) {
    throw await errorFromResponse(response);
  }

  return readJson<T>(response);
}

/** Test hook: forget any in-flight refresh between cases. */
export function __resetClientForTests(): void {
  inflightRefresh = null;
  clearAccessToken();
}
