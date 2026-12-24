import { apiRequest, refreshSession } from "./client";
import { ApiError } from "./errors";
import { clearAccessToken, setAccessToken } from "./token-store";
import { ROLES, type AuthProfile, type TokenResponse } from "./types";

/**
 * Validates data at the API boundary. TypeScript types are not runtime checks,
 * and an unknown role must fail closed rather than reach the role-aware shell.
 */
export function parseProfile(value: unknown): AuthProfile {
  const fail = () =>
    new ApiError({
      status: 200,
      kind: "unknown",
      message: "The server returned an unreadable profile.",
    });

  if (!value || typeof value !== "object") throw fail();

  const record = value as Record<string, unknown>;
  const role = record.role;

  if (
    typeof record.id !== "string" ||
    typeof record.email !== "string" ||
    typeof role !== "string" ||
    !(ROLES as readonly string[]).includes(role)
  ) {
    throw fail();
  }

  let merchant: AuthProfile["merchant"] = null;

  if (record.merchant !== null && record.merchant !== undefined) {
    const m = record.merchant as Record<string, unknown>;
    if (
      typeof m.id !== "string" ||
      typeof m.name !== "string" ||
      typeof m.slug !== "string" ||
      typeof m.status !== "string"
    ) {
      throw fail();
    }
    merchant = { id: m.id, name: m.name, slug: m.slug, status: m.status };
  }

  if (role === "MERCHANT" && merchant === null) throw fail();

  return {
    id: record.id,
    email: record.email,
    role: role as AuthProfile["role"],
    merchantId: typeof record.merchantId === "string" ? record.merchantId : null,
    merchant,
  };
}

export async function fetchProfile(signal?: AbortSignal): Promise<AuthProfile> {
  return parseProfile(await apiRequest<unknown>("/auth/me", { signal }));
}

export async function login(email: string, password: string): Promise<void> {
  const body = await apiRequest<TokenResponse>("/auth/login", {
    method: "POST",
    body: { email: email.trim(), password },
    authenticated: false,
    withCookies: true,
  });

  if (typeof body?.accessToken !== "string") {
    throw new ApiError({
      status: 200,
      kind: "unknown",
      message: "The server returned an unreadable response.",
    });
  }

  setAccessToken(body.accessToken);
}

/**
 * Restores a session after a page load from the refresh cookie. Resolves with
 * the profile, or null when there is no valid session. Network and server
 * failures are rethrown so the UI can offer a retry instead of signing out.
 */
export async function restoreSession(): Promise<AuthProfile | null> {
  try {
    await refreshSession();
  } catch (error) {
    if (error instanceof ApiError && error.kind === "unauthorized") {
      return null;
    }
    throw error;
  }

  return fetchProfile();
}

/**
 * Revokes the session on the server and always clears local state, even when
 * the request fails, so the UI never stays signed in after a sign-out click.
 */
export async function logout(): Promise<{ revoked: boolean }> {
  try {
    await apiRequest("/auth/logout", {
      method: "POST",
      authenticated: false,
      withCookies: true,
    });
    return { revoked: true };
  } catch {
    return { revoked: false };
  } finally {
    clearAccessToken();
  }
}
