import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import { Logger } from "@nestjs/common";
import { hashRefreshToken } from "../src/auth/utils/refresh-token.util";
import {
  ALLOWED_ORIGIN,
  CSRF_HEADERS,
  cookieHeader,
  createTestApp,
  extractRefreshCookie,
  type TestContext,
} from "./helpers/test-app";

let ctx: TestContext;

const post = (path: string, init: { headers?: Record<string, string>; body?: unknown } = {}) =>
  fetch(`${ctx.baseUrl}${path}`, {
    method: "POST",
    headers: init.headers ?? CSRF_HEADERS,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });

async function login(
  account: { email: string; password: string },
  headers: Record<string, string> = CSRF_HEADERS,
) {
  return post("/auth/login", { headers, body: { email: account.email, password: account.password } });
}

before(async () => {
  ctx = await createTestApp();
});
beforeEach(() => {
  // Each test gets a fresh rate-limit window; the dedicated rate-limit tests
  // below exercise the limiter explicitly.
  ctx.redis.reset();
});
after(async () => {
  await ctx.close();
});

describe("POST /auth/login", () => {
  it("returns the access token and profile, and puts the refresh token only in an HttpOnly cookie", async () => {
    const response = await login(ctx.accounts.admin);
    assert.equal(response.status, 200);

    const body = await response.json();
    assert.equal(typeof body.accessToken, "string");
    assert.equal(body.tokenType, "Bearer");
    assert.equal(body.user.role, "SUPER_ADMIN");
    assert.equal("refreshToken" in body, false);
    assert.equal(response.headers.get("cache-control"), "no-store");

    const { raw, value } = extractRefreshCookie(response);
    assert.ok(raw && value, "refresh cookie must be set");
    assert.match(raw, /HttpOnly/i);
    assert.match(raw, /SameSite=Strict/i);
    assert.match(raw, /Path=\/api\/v1\/auth(;|$)/);
    assert.match(raw, /Max-Age=2592000/);
    assert.doesNotMatch(raw, /Secure/i, "Secure is off outside production");
    assert.equal(JSON.stringify(body).includes(value as string), false);
  });

  it("stores only a SHA-256 hash of the refresh token", async () => {
    const response = await login(ctx.accounts.merchant);
    const { value } = extractRefreshCookie(response);
    const stored = ctx.prisma.refreshToken.rows.map((row) => row.tokenHash);

    assert.ok(value);
    assert.equal(stored.includes(value as string), false);
    assert.ok(stored.every((hash) => /^[0-9a-f]{64}$/.test(hash)));
  });

  it("rejects wrong credentials generically and sets no cookie", async () => {
    const unknown = await login({ email: "nobody@example.test", password: "x".repeat(14) });
    const wrong = await login({ email: ctx.accounts.admin.email, password: "x".repeat(14) });

    for (const response of [unknown, wrong]) {
      assert.equal(response.status, 401);
      assert.equal(extractRefreshCookie(response).raw, undefined);
    }
    assert.equal((await unknown.json()).message, (await wrong.json()).message);
  });

  it("does not sign in users of a suspended merchant", async () => {
    const response = await login(ctx.accounts.suspended);
    assert.equal(response.status, 401);
    assert.equal(extractRefreshCookie(response).raw, undefined);
  });

  it("rejects malformed bodies with 400", async () => {
    const response = await post("/auth/login", { body: { email: "not-an-email", password: "x" } });
    assert.equal(response.status, 400);
  });
});

describe("CSRF and origin protection", () => {
  const without = (drop: string) => {
    const { [drop]: _removed, ...rest } = CSRF_HEADERS as Record<string, string>;
    return rest;
  };

  for (const path of ["/auth/login", "/auth/refresh", "/auth/logout"]) {
    it(`${path} rejects a missing Origin header`, async () => {
      const response = await post(path, { headers: without("Origin"), body: {} });
      assert.equal(response.status, 403);
      assert.equal(extractRefreshCookie(response).raw, undefined);
    });

    it(`${path} rejects an Origin that is not allow-listed`, async () => {
      const response = await post(path, {
        headers: { ...CSRF_HEADERS, Origin: "https://evil.example" },
        body: {},
      });
      assert.equal(response.status, 403);
    });

    it(`${path} rejects a request without the CSRF header`, async () => {
      const response = await post(path, { headers: without("X-Requested-With"), body: {} });
      assert.equal(response.status, 403);
    });
  }

  it("does not perform a login when the CSRF check fails (no login CSRF)", async () => {
    const before = ctx.prisma.refreshToken.rows.length;
    await post("/auth/login", {
      headers: { ...CSRF_HEADERS, Origin: "https://evil.example" },
      body: { email: ctx.accounts.admin.email, password: ctx.accounts.admin.password },
    });
    assert.equal(ctx.prisma.refreshToken.rows.length, before);
  });

  it("does not use the cookie at all when the Origin check fails", async () => {
    const { value } = extractRefreshCookie(await login(ctx.accounts.admin));
    const response = await post("/auth/refresh", {
      headers: { ...CSRF_HEADERS, Origin: "https://evil.example", ...cookieHeader(value as string) },
    });
    assert.equal(response.status, 403);

    const stillValid = await post("/auth/refresh", {
      headers: { ...CSRF_HEADERS, ...cookieHeader(value as string) },
    });
    assert.equal(stillValid.status, 200, "token must not have been consumed by the forged request");
  });
});

describe("CORS", () => {
  const preflight = (origin: string) =>
    fetch(`${ctx.baseUrl}/auth/refresh`, {
      method: "OPTIONS",
      headers: {
        Origin: origin,
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "x-requested-with,content-type",
      },
    });

  it("approves credentialed preflight for the dashboard origin only", async () => {
    const ok = await preflight(ALLOWED_ORIGIN);
    assert.equal(ok.headers.get("access-control-allow-origin"), ALLOWED_ORIGIN);
    assert.equal(ok.headers.get("access-control-allow-credentials"), "true");
    assert.match(ok.headers.get("access-control-allow-headers") ?? "", /x-requested-with/i);

    const evil = await preflight("https://evil.example");
    assert.equal(evil.headers.get("access-control-allow-origin"), null);
  });
});

describe("POST /auth/refresh", () => {
  it("rotates the cookie, returns a new access token, and never returns the refresh token in JSON", async () => {
    const first = extractRefreshCookie(await login(ctx.accounts.admin)).value as string;

    const response = await post("/auth/refresh", { headers: { ...CSRF_HEADERS, ...cookieHeader(first) } });
    assert.equal(response.status, 200);

    const body = await response.json();
    assert.equal(typeof body.accessToken, "string");
    assert.equal("refreshToken" in body, false);

    const rotated = extractRefreshCookie(response);
    assert.ok(rotated.value && rotated.value !== first);
    assert.match(rotated.raw as string, /HttpOnly/i);
  });

  it("detects reuse of a rotated token, revokes the whole family, and clears the cookie", async () => {
    const original = extractRefreshCookie(await login(ctx.accounts.admin)).value as string;
    const rotated = await post("/auth/refresh", { headers: { ...CSRF_HEADERS, ...cookieHeader(original) } });
    const newest = extractRefreshCookie(rotated).value as string;

    const replay = await post("/auth/refresh", { headers: { ...CSRF_HEADERS, ...cookieHeader(original) } });
    assert.equal(replay.status, 401);
    assert.match(extractRefreshCookie(replay).raw ?? "", /(Expires=Thu, 01 Jan 1970|Max-Age=0)/);

    const legitimateButRevoked = await post("/auth/refresh", {
      headers: { ...CSRF_HEADERS, ...cookieHeader(newest) },
    });
    assert.equal(legitimateButRevoked.status, 401, "family revocation must also kill the newest token");
  });

  it("returns 401 without a cookie and ignores a refresh token supplied in the body", async () => {
    const stolen = extractRefreshCookie(await login(ctx.accounts.admin)).value as string;

    const noCookie = await post("/auth/refresh", { body: { refreshToken: stolen } });
    assert.equal(noCookie.status, 401);
  });

  it("rejects a malformed cookie value", async () => {
    const response = await post("/auth/refresh", { headers: { ...CSRF_HEADERS, ...cookieHeader("short") } });
    assert.equal(response.status, 401);
  });

  it("refuses to refresh once the merchant is suspended", async () => {
    const value = extractRefreshCookie(await login(ctx.accounts.merchant)).value as string;
    const merchant = ctx.prisma.merchant.rows.find((m) => m.id === ctx.accounts.merchant.merchantId)!;
    merchant.status = "SUSPENDED";

    try {
      const response = await post("/auth/refresh", { headers: { ...CSRF_HEADERS, ...cookieHeader(value) } });
      assert.equal(response.status, 401);
    } finally {
      merchant.status = "ACTIVE";
    }
  });
});

describe("POST /auth/logout", () => {
  it("revokes the token family and clears the cookie with matching attributes", async () => {
    const value = extractRefreshCookie(await login(ctx.accounts.admin)).value as string;

    const response = await post("/auth/logout", { headers: { ...CSRF_HEADERS, ...cookieHeader(value) } });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { success: true });

    const cleared = extractRefreshCookie(response).raw ?? "";
    assert.match(cleared, /upp_refresh=;/);
    assert.match(cleared, /Path=\/api\/v1\/auth/);
    assert.match(cleared, /HttpOnly/i);
    assert.match(cleared, /(Expires=Thu, 01 Jan 1970|Max-Age=0)/);

    const afterLogout = await post("/auth/refresh", { headers: { ...CSRF_HEADERS, ...cookieHeader(value) } });
    assert.equal(afterLogout.status, 401);
  });

  it("is idempotent and still clears the cookie when none was sent", async () => {
    const response = await post("/auth/logout", { body: {} });
    assert.equal(response.status, 200);
    assert.match(extractRefreshCookie(response).raw ?? "", /upp_refresh=;/);
  });
});

describe("logout: revocation must succeed before the cookie is cleared", () => {
  type Method = "findUnique" | "updateMany";
  const SET_COOKIE_ATTRIBUTES = ["path", "httponly", "secure", "samesite", "domain"];

  const logoutWith = (value: string) =>
    post("/auth/logout", { headers: { ...CSRF_HEADERS, ...cookieHeader(value) } });

  const rowFor = (value: string) =>
    ctx.prisma.refreshToken.rows.find((row) => row.tokenHash === hashRefreshToken(value));

  // Rows created by the service leave revokedAt unset; unset and null both mean active.
  const isActive = (row: { revokedAt?: Date | null }) => row.revokedAt == null;

  const familyOf = (value: string) => {
    const row = rowFor(value);
    assert.ok(row, "token row must exist");
    return ctx.prisma.refreshToken.rows.filter((candidate) => candidate.familyId === row.familyId);
  };

  const attributesOf = (setCookie: string) =>
    setCookie
      .split(";")
      .slice(1)
      .map((part) => part.trim().toLowerCase())
      .filter((part) => SET_COOKIE_ATTRIBUTES.some((name) => part === name || part.startsWith(`${name}=`)))
      .sort();

  /** Simulates a database outage on one Prisma call and always restores it. */
  async function withDatabaseFailure<T>(method: Method, run: () => Promise<T>): Promise<T> {
    const table = ctx.prisma.refreshToken as unknown as Record<string, unknown>;
    table[method] = async () => {
      throw new Error("simulated database outage");
    };
    // The unhandled error is expected here; keep the test output readable.
    Logger.overrideLogger(false);
    try {
      return await run();
    } finally {
      delete table[method];
      Logger.overrideLogger(["log", "error", "warn", "debug", "verbose", "fatal"]);
    }
  }

  it("A. revokes the whole family, clears the cookie, and the old token can no longer refresh", async () => {
    const first = extractRefreshCookie(await login(ctx.accounts.admin)).value as string;
    const rotated = await post("/auth/refresh", { headers: { ...CSRF_HEADERS, ...cookieHeader(first) } });
    const newest = extractRefreshCookie(rotated).value as string;

    assert.equal(familyOf(newest).length, 2, "rotation puts both tokens in one family");
    assert.ok(familyOf(newest).some(isActive));

    const response = await logoutWith(newest);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { success: true });

    assert.ok(familyOf(newest).every((row) => row.revokedAt instanceof Date), "every token in the family is revoked");

    const cleared = extractRefreshCookie(response).raw ?? "";
    assert.match(cleared, /^upp_refresh=;/);
    assert.match(cleared, /(Expires=Thu, 01 Jan 1970|Max-Age=0)/);

    for (const value of [first, newest]) {
      const refresh = await post("/auth/refresh", { headers: { ...CSRF_HEADERS, ...cookieHeader(value) } });
      assert.equal(refresh.status, 401);
    }
  });

  for (const method of ["updateMany", "findUnique"] as const) {
    it(`B. a database failure in ${method} keeps the cookie, returns a server error, and leaves the session active`, async () => {
      const value = extractRefreshCookie(await login(ctx.accounts.admin)).value as string;

      const response = await withDatabaseFailure(method, () => logoutWith(value));

      assert.equal(response.status, 500);
      assert.equal(response.headers.getSetCookie().length, 0, "no Set-Cookie header, so the browser keeps its cookie");
      assert.equal(response.headers.get("cache-control"), "no-store");

      const text = await response.text();
      assert.doesNotMatch(text, /success/);
      assert.doesNotMatch(text, /simulated database outage/, "internal error text is not exposed");
      assert.equal(text.includes(value), false);

      assert.ok(
        familyOf(value).every(isActive),
        "nothing was revoked, so the server-side session is still active",
      );

      // The user still holds a working credential, so a retry is possible.
      const stillWorks = await post("/auth/refresh", { headers: { ...CSRF_HEADERS, ...cookieHeader(value) } });
      assert.equal(stillWorks.status, 200);
      const rotatedValue = extractRefreshCookie(stillWorks).value as string;

      const retry = await logoutWith(rotatedValue);
      assert.equal(retry.status, 200);
      assert.match(extractRefreshCookie(retry).raw ?? "", /^upp_refresh=;/);
      assert.ok(familyOf(rotatedValue).every((row) => row.revokedAt instanceof Date));
    });
  }

  it("C. without a cookie, logout stays idempotent and clears any stale cookie", async () => {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const response = await post("/auth/logout", { body: {} });
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), { success: true });
      assert.match(extractRefreshCookie(response).raw ?? "", /^upp_refresh=;/);
    }
  });

  it("C. a malformed cookie value is treated as no cookie: success and cleared", async () => {
    const response = await logoutWith("short");
    assert.equal(response.status, 200);
    assert.match(extractRefreshCookie(response).raw ?? "", /^upp_refresh=;/);
  });

  it("D. tokens that are unknown, already revoked, or expired are not failures", async () => {
    const unknown = await logoutWith("x".repeat(43));
    assert.equal(unknown.status, 200);
    assert.match(extractRefreshCookie(unknown).raw ?? "", /^upp_refresh=;/);

    const value = extractRefreshCookie(await login(ctx.accounts.admin)).value as string;
    assert.equal((await logoutWith(value)).status, 200);
    const again = await logoutWith(value);
    assert.equal(again.status, 200, "second logout with the same token is idempotent");
    assert.match(extractRefreshCookie(again).raw ?? "", /^upp_refresh=;/);

    const expiring = extractRefreshCookie(await login(ctx.accounts.admin)).value as string;
    (rowFor(expiring) as { expiresAt: Date }).expiresAt = new Date(Date.now() - 1000);
    const expired = await logoutWith(expiring);
    assert.equal(expired.status, 200);
    assert.match(extractRefreshCookie(expired).raw ?? "", /^upp_refresh=;/);
    assert.ok(familyOf(expiring).every((row) => row.revokedAt instanceof Date), "even an expired token's family is closed");
  });

  it("the deletion cookie uses the same attributes as the cookie it removes", async () => {
    const loginResponse = await login(ctx.accounts.admin);
    const set = extractRefreshCookie(loginResponse);
    const cleared = extractRefreshCookie(await logoutWith(set.value as string));

    assert.deepEqual(attributesOf(cleared.raw as string), attributesOf(set.raw as string));
  });

  it("logout still rejects forged cross-site requests without touching the session", async () => {
    const value = extractRefreshCookie(await login(ctx.accounts.admin)).value as string;

    const forged = await post("/auth/logout", {
      headers: { ...CSRF_HEADERS, Origin: "https://evil.example", ...cookieHeader(value) },
    });
    assert.equal(forged.status, 403);
    assert.equal(forged.headers.getSetCookie().length, 0);
    assert.ok(familyOf(value).every(isActive), "a forged logout must not revoke anything");
  });
});

describe("GET /auth/me and role enforcement", () => {
  const accessToken = async (account: { email: string; password: string }) => {
    const response = await login(account);
    const body = await response.json();
    assert.ok(body.accessToken, `login for ${account.email} returned ${response.status}: ${JSON.stringify(body)}`);
    return body.accessToken as string;
  };

  it("returns profile and merchant identity for a merchant user", async () => {
    const token = await accessToken(ctx.accounts.merchant);
    const response = await fetch(`${ctx.baseUrl}/auth/me`, { headers: { Authorization: `Bearer ${token}` } });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");

    const me = await response.json();
    assert.equal(me.email, ctx.accounts.merchant.email);
    assert.equal(me.role, "MERCHANT");
    assert.equal(me.merchant.slug, "test-merchant-a");
    assert.equal(me.merchant.status, "ACTIVE");
    assert.equal("passwordHash" in me, false);
  });

  it("returns merchant: null for the super admin", async () => {
    const token = await accessToken(ctx.accounts.admin);
    const me = await (await fetch(`${ctx.baseUrl}/auth/me`, { headers: { Authorization: `Bearer ${token}` } })).json();
    assert.equal(me.role, "SUPER_ADMIN");
    assert.equal(me.merchant, null);
  });

  it("rejects missing and tampered tokens", async () => {
    assert.equal((await fetch(`${ctx.baseUrl}/auth/me`)).status, 401);
    const token = await accessToken(ctx.accounts.admin);
    const tampered = `${token.slice(0, -4)}AAAA`;
    assert.equal(
      (await fetch(`${ctx.baseUrl}/auth/me`, { headers: { Authorization: `Bearer ${tampered}` } })).status,
      401,
    );
  });

  it("stops honouring an access token when the merchant is suspended", async () => {
    const token = await accessToken(ctx.accounts.merchant);
    const merchant = ctx.prisma.merchant.rows.find((m) => m.id === ctx.accounts.merchant.merchantId)!;
    merchant.status = "SUSPENDED";
    try {
      const response = await fetch(`${ctx.baseUrl}/auth/me`, { headers: { Authorization: `Bearer ${token}` } });
      assert.equal(response.status, 401);
    } finally {
      merchant.status = "ACTIVE";
    }
  });

  it("limits merchant management to SUPER_ADMIN", async () => {
    const merchantToken = await accessToken(ctx.accounts.merchant);
    const adminToken = await accessToken(ctx.accounts.admin);

    const denied = await fetch(`${ctx.baseUrl}/merchants`, { headers: { Authorization: `Bearer ${merchantToken}` } });
    assert.equal(denied.status, 403);
    assert.equal((await fetch(`${ctx.baseUrl}/merchants`)).status, 401);

    const allowed = await fetch(`${ctx.baseUrl}/merchants?limit=1`, { headers: { Authorization: `Bearer ${adminToken}` } });
    assert.equal(allowed.status, 200);
    const list = await allowed.json();
    assert.equal(list.pagination.limit, 1);
    assert.equal(list.data.length, 1);
    assert.ok(list.pagination.total >= 2);
  });
});

describe("login rate limiting and Redis failure", () => {
  it("answers 429 after five attempts for the same email and address", async () => {
    const target = { email: "limited@example.test", password: "x".repeat(14) };
    const statuses: number[] = [];
    for (let i = 0; i < 6; i += 1) {
      statuses.push((await login(target)).status);
    }
    assert.deepEqual(statuses.slice(0, 5), [401, 401, 401, 401, 401]);
    assert.equal(statuses[5], 429);
  });

  it("fails closed with 503 and no cookie when Redis is unavailable", async () => {
    ctx.redis.unavailable = true;
    try {
      const response = await login(ctx.accounts.admin);
      assert.equal(response.status, 503);
      assert.equal(extractRefreshCookie(response).raw, undefined);
    } finally {
      ctx.redis.unavailable = false;
    }
  });
});

// Keep this describe LAST in the file. Passport registers strategies globally per
// process, so booting a second app here replaces the first app's JWT strategy
// (and its secret); any test that ran afterwards would see valid tokens rejected.
describe("Secure cookie configuration over HTTP stack", () => {
  it("adds Secure and a cross-site SameSite=None when explicitly configured, and the deletion cookie matches", async () => {
    const secure = await createTestApp({ AUTH_COOKIE_SECURE: "true", AUTH_COOKIE_SAMESITE: "none" });
    try {
      const request = (path: string, headers: Record<string, string>, body?: unknown) =>
        fetch(`${secure.baseUrl}${path}`, {
          method: "POST",
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
        });

      const loggedIn = await request("/auth/login", CSRF_HEADERS, {
        email: secure.accounts.admin.email,
        password: secure.accounts.admin.password,
      });
      const set = extractRefreshCookie(loggedIn);
      const raw = set.raw ?? "";
      assert.match(raw, /; Secure/i);
      assert.match(raw, /SameSite=None/i);
      assert.match(raw, /HttpOnly/i);

      const cleared = extractRefreshCookie(
        await request("/auth/logout", { ...CSRF_HEADERS, ...cookieHeader(set.value as string) }),
      ).raw ?? "";

      const attributes = (cookie: string) =>
        cookie
          .split(";")
          .slice(1)
          .map((part) => part.trim().toLowerCase())
          .filter((part) => ["path", "httponly", "secure", "samesite", "domain"].some((n) => part === n || part.startsWith(`${n}=`)))
          .sort();

      assert.match(cleared, /^upp_refresh=;/);
      assert.deepEqual(attributes(cleared), attributes(raw), "deleting cookie must match the original's Secure/SameSite/Path");
    } finally {
      await secure.close();
    }
  });
});
