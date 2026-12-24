import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiRequest, __resetClientForTests, refreshSession } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import { onSessionExpired } from "@/lib/api/session-events";
import { getAccessToken, setAccessToken } from "@/lib/api/token-store";
import { headerOf, jsonResponse, mockFetch } from "./helpers";

const BASE = "http://localhost:3001/api/v1";

beforeEach(() => __resetClientForTests());
afterEach(() => vi.unstubAllGlobals());

describe("apiRequest", () => {
  it("sends the bearer token, omits cookies, and builds the query string", async () => {
    setAccessToken("token-1");
    const fetchMock = mockFetch(() => jsonResponse(200, { ok: true }));

    await apiRequest("/merchants", { query: { page: 2, search: "", status: undefined, limit: 20 } });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${BASE}/merchants?page=2&limit=20`);
    expect(headerOf(init, "Authorization")).toBe("Bearer token-1");
    expect(init.credentials).toBe("omit");
    expect(headerOf(init, "X-Requested-With")).toBeUndefined();
  });

  it("sends cookies and the CSRF header only on credentialed auth calls", async () => {
    const fetchMock = mockFetch(() => jsonResponse(200, {}));

    await apiRequest("/auth/logout", { method: "POST", authenticated: false, withCookies: true });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(init.credentials).toBe("include");
    expect(headerOf(init, "X-Requested-With")).toBe("upp-dashboard");
    expect(headerOf(init, "Authorization")).toBeUndefined();
  });

  it("refreshes once on 401, then retries the original request with the new token", async () => {
    setAccessToken("expired");
    const fetchMock = mockFetch((url, init) => {
      if (url.endsWith("/auth/refresh")) return jsonResponse(200, { accessToken: "fresh", tokenType: "Bearer", expiresIn: 900 });
      return headerOf(init, "Authorization") === "Bearer fresh"
        ? jsonResponse(200, { data: 1 })
        : jsonResponse(401, { message: "Unauthorized" });
    });

    await expect(apiRequest("/merchants")).resolves.toEqual({ data: 1 });
    expect(fetchMock.mock.calls.map(([url]) => String(url).replace(BASE, ""))).toEqual([
      "/merchants",
      "/auth/refresh",
      "/merchants",
    ]);
    expect(getAccessToken()).toBe("fresh");
  });

  it("shares one refresh between simultaneous 401s", async () => {
    setAccessToken("expired");
    let refreshCalls = 0;
    mockFetch(async (url, init) => {
      if (url.endsWith("/auth/refresh")) {
        refreshCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 10));
        return jsonResponse(200, { accessToken: "fresh", tokenType: "Bearer", expiresIn: 900 });
      }
      return headerOf(init, "Authorization") === "Bearer fresh" ? jsonResponse(200, {}) : jsonResponse(401, {});
    });

    await Promise.all([apiRequest("/a"), apiRequest("/b"), apiRequest("/c"), apiRequest("/d")]);
    expect(refreshCalls).toBe(1);
  });

  it("retries with the already-refreshed token instead of rotating again when a 401 arrives late", async () => {
    setAccessToken("expired");
    let refreshCalls = 0;
    mockFetch(async (url, init) => {
      if (url.endsWith("/auth/refresh")) {
        refreshCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return jsonResponse(200, { accessToken: "fresh", tokenType: "Bearer", expiresIn: 900 });
      }
      if (headerOf(init, "Authorization") === "Bearer fresh") return jsonResponse(200, {});
      // The second request's rejection reaches the client after the first
      // request's refresh has already finished.
      if (url.endsWith("/slow")) await new Promise((resolve) => setTimeout(resolve, 60));
      return jsonResponse(401, {});
    });

    await Promise.all([apiRequest("/fast"), apiRequest("/slow")]);
    expect(refreshCalls).toBe(1);
  });

  it("shares one in-flight refreshSession call (StrictMode double effect)", async () => {
    let calls = 0;
    mockFetch(async () => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return jsonResponse(200, { accessToken: "fresh", tokenType: "Bearer", expiresIn: 900 });
    });

    await Promise.all([refreshSession(), refreshSession()]);
    expect(calls).toBe(1);

    await refreshSession();
    expect(calls).toBe(2);
  });

  it("does not loop: a 401 after the retry ends the session without a second refresh", async () => {
    setAccessToken("expired");
    const expired = vi.fn();
    const off = onSessionExpired(expired);

    const fetchMock = mockFetch((url) =>
      url.endsWith("/auth/refresh")
        ? jsonResponse(200, { accessToken: "fresh", tokenType: "Bearer", expiresIn: 900 })
        : jsonResponse(401, { message: "Unauthorized" }),
    );

    await expect(apiRequest("/merchants")).rejects.toMatchObject({ kind: "unauthorized" });
    expect(fetchMock.mock.calls.filter(([url]) => String(url).endsWith("/auth/refresh"))).toHaveLength(1);
    expect(expired).toHaveBeenCalledTimes(1);
    expect(getAccessToken()).toBeNull();
    off();
  });

  it("clears the token and announces expiry when the refresh itself is rejected", async () => {
    setAccessToken("expired");
    const expired = vi.fn();
    const off = onSessionExpired(expired);

    const fetchMock = mockFetch(() => jsonResponse(401, { message: "Invalid refresh token" }));

    await expect(apiRequest("/merchants")).rejects.toBeInstanceOf(ApiError);
    // original request + one refresh; the failed refresh is never retried
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(expired).toHaveBeenCalledTimes(1);
    expect(getAccessToken()).toBeNull();
    off();
  });

  it("does not treat a network failure during refresh as session expiry", async () => {
    setAccessToken("expired");
    const expired = vi.fn();
    const off = onSessionExpired(expired);

    mockFetch((url) => {
      if (url.endsWith("/auth/refresh")) throw new TypeError("fetch failed");
      return jsonResponse(401, {});
    });

    await expect(apiRequest("/merchants")).rejects.toMatchObject({ kind: "network" });
    expect(expired).not.toHaveBeenCalled();
    off();
  });

  it("never refreshes for unauthenticated calls such as login", async () => {
    const fetchMock = mockFetch(() => jsonResponse(401, { message: "Invalid email or password" }));

    await expect(
      apiRequest("/auth/login", { method: "POST", body: {}, authenticated: false, withCookies: true }),
    ).rejects.toMatchObject({ kind: "unauthorized", message: "Invalid email or password" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("maps statuses to error kinds and reads Retry-After", async () => {
    mockFetch(() => jsonResponse(429, { message: "Too many" }, { "Retry-After": "42" }));
    await expect(apiRequest("/x", { authenticated: false })).rejects.toMatchObject({
      kind: "rate_limited",
      retryAfterSeconds: 42,
    });

    mockFetch(() => jsonResponse(503, { message: "internal detail" }));
    const error = await apiRequest("/x", { authenticated: false }).catch((e: ApiError) => e);
    expect(error).toMatchObject({ kind: "unavailable" });
    expect((error as ApiError).message).not.toContain("internal detail");
  });

  it("surfaces unreadable success bodies instead of returning undefined", async () => {
    mockFetch(() => new Response("<html>", { status: 200 }));
    await expect(apiRequest("/x", { authenticated: false })).rejects.toMatchObject({ kind: "unknown" });
  });
});
