import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { login, logout, restoreSession } from "@/lib/api/auth";
import { __resetClientForTests } from "@/lib/api/client";
import { getAccessToken, setAccessToken } from "@/lib/api/token-store";
import { jsonResponse, mockFetch } from "./helpers";

const profile = { id: "u1", email: "a@example.test", role: "SUPER_ADMIN", merchantId: null, merchant: null };

beforeEach(() => __resetClientForTests());
afterEach(() => vi.unstubAllGlobals());

describe("session lifecycle", () => {
  it("login keeps the access token in memory only", async () => {
    mockFetch(() => jsonResponse(200, { accessToken: "a-token", tokenType: "Bearer", expiresIn: 900, user: profile }));
    await login(" a@example.test ", "pw");
    expect(getAccessToken()).toBe("a-token");
  });

  it("restoreSession returns the profile after a successful refresh", async () => {
    mockFetch((url) =>
      url.endsWith("/auth/refresh")
        ? jsonResponse(200, { accessToken: "fresh", tokenType: "Bearer", expiresIn: 900 })
        : jsonResponse(200, profile),
    );
    await expect(restoreSession()).resolves.toMatchObject({ email: "a@example.test" });
  });

  it("restoreSession returns null when there is no valid cookie", async () => {
    mockFetch(() => jsonResponse(401, { message: "Invalid refresh token" }));
    await expect(restoreSession()).resolves.toBeNull();
  });

  it("restoreSession rethrows network and server failures instead of signing the user out", async () => {
    mockFetch(() => {
      throw new TypeError("fetch failed");
    });
    await expect(restoreSession()).rejects.toMatchObject({ kind: "network" });

    __resetClientForTests();
    mockFetch(() => jsonResponse(503, {}));
    await expect(restoreSession()).rejects.toMatchObject({ kind: "unavailable" });
  });

  it("logout clears the token even when the server cannot be reached", async () => {
    setAccessToken("a-token");
    mockFetch(() => {
      throw new TypeError("fetch failed");
    });
    await expect(logout()).resolves.toEqual({ revoked: false });
    expect(getAccessToken()).toBeNull();
  });

  it("logout reports revocation when the server confirms", async () => {
    setAccessToken("a-token");
    mockFetch(() => jsonResponse(200, { success: true }));
    await expect(logout()).resolves.toEqual({ revoked: true });
    expect(getAccessToken()).toBeNull();
  });
});
