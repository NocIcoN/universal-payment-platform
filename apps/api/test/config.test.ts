import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ConfigService } from "@nestjs/config";
import { getAuthCookieConfig } from "../src/config/auth-cookie.config";
import { getDashboardOrigins } from "../src/config/dashboard-origins.config";
import { readCookie } from "../src/auth/utils/cookie-header.util";

const cfg = (values: Record<string, string | undefined>) =>
  new ConfigService(values);

describe("auth cookie configuration", () => {
  it("defaults to HttpOnly-capable, SameSite=strict, narrow path, not Secure outside production", () => {
    const config = getAuthCookieConfig(cfg({ NODE_ENV: "development" }));
    assert.equal(config.sameSite, "strict");
    assert.equal(config.secure, false);
    assert.equal(config.path, "/api/v1/auth");
    assert.equal(config.domain, undefined);
  });

  it("is Secure by default in production", () => {
    assert.equal(getAuthCookieConfig(cfg({ NODE_ENV: "production" })).secure, true);
  });

  it("refuses an insecure cookie in production", () => {
    assert.throws(
      () => getAuthCookieConfig(cfg({ NODE_ENV: "production", AUTH_COOKIE_SECURE: "false" })),
      /must be true in production/,
    );
  });

  it("refuses SameSite=none without Secure", () => {
    assert.throws(
      () => getAuthCookieConfig(cfg({ NODE_ENV: "development", AUTH_COOKIE_SAMESITE: "none" })),
      /requires a Secure cookie/,
    );
    assert.equal(
      getAuthCookieConfig(
        cfg({ NODE_ENV: "development", AUTH_COOKIE_SAMESITE: "none", AUTH_COOKIE_SECURE: "true" }),
      ).sameSite,
      "none",
    );
  });

  it("rejects unknown SameSite values, bad booleans, and malformed domains", () => {
    assert.throws(() => getAuthCookieConfig(cfg({ AUTH_COOKIE_SAMESITE: "maybe" })));
    assert.throws(() => getAuthCookieConfig(cfg({ AUTH_COOKIE_SECURE: "yes" })));
    assert.throws(() => getAuthCookieConfig(cfg({ AUTH_COOKIE_DOMAIN: "evil.com; Path=/" })));
  });
});

describe("dashboard origin allowlist", () => {
  it("falls back to localhost only outside production", () => {
    assert.deepEqual(getDashboardOrigins(cfg({ NODE_ENV: "development" })), [
      "http://localhost:3000",
    ]);
    assert.throws(() => getDashboardOrigins(cfg({ NODE_ENV: "production" })));
  });

  it("accepts several bare origins and normalises trailing slashes", () => {
    assert.deepEqual(
      getDashboardOrigins(
        cfg({ DASHBOARD_ORIGIN: "https://app.example.com/, https://admin.example.com" }),
      ),
      ["https://app.example.com", "https://admin.example.com"],
    );
  });

  it("rejects wildcards, paths, other schemes, and http in production", () => {
    for (const bad of ["*", "https://*.example.com", "https://app.example.com/dash", "ftp://x.example.com", "not a url"]) {
      assert.throws(() => getDashboardOrigins(cfg({ DASHBOARD_ORIGIN: bad })), Error, bad);
    }
    assert.throws(() =>
      getDashboardOrigins(cfg({ NODE_ENV: "production", DASHBOARD_ORIGIN: "http://app.example.com" })),
    );
  });
});

describe("readCookie", () => {
  it("reads the named cookie among others", () => {
    assert.equal(readCookie("a=1; upp_refresh=abc_DEF-123; b=2", "upp_refresh"), "abc_DEF-123");
  });

  it("returns undefined when absent, empty header, or malformed encoding", () => {
    assert.equal(readCookie(undefined, "upp_refresh"), undefined);
    assert.equal(readCookie("a=1", "upp_refresh"), undefined);
    assert.equal(readCookie("upp_refresh=%E0%A4%A", "upp_refresh"), undefined);
  });

  it("does not match a cookie whose name merely ends with the target", () => {
    assert.equal(readCookie("x_upp_refresh=evil", "upp_refresh"), undefined);
  });
});
