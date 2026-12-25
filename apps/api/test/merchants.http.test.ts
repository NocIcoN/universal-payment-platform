import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import { CSRF_HEADERS, createTestApp, type TestContext } from "./helpers/test-app";

let ctx: TestContext;
let adminToken: string;
let merchantToken: string;

const api = (path: string, token: string | null, init: { method?: string; body?: unknown } = {}) =>
  fetch(`${ctx.baseUrl}${path}`, {
    method: init.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });

async function signIn(account: { email: string; password: string }): Promise<string> {
  const response = await fetch(`${ctx.baseUrl}/auth/login`, {
    method: "POST",
    headers: CSRF_HEADERS,
    body: JSON.stringify({ email: account.email, password: account.password }),
  });
  return (await response.json()).accessToken;
}

before(async () => {
  ctx = await createTestApp();
  adminToken = await signIn(ctx.accounts.admin);
  merchantToken = await signIn(ctx.accounts.merchant);
});
beforeEach(() => ctx.redis.reset());
after(async () => {
  await ctx.close();
});

describe("merchant management API used by the dashboard", () => {
  it("creates a pending merchant and returns the full record", async () => {
    const response = await api("/merchants", adminToken, {
      method: "POST",
      body: { name: "Pilot Clinic", slug: "pilot-clinic", contactEmail: "hello@pilot.example.test" },
    });
    assert.equal(response.status, 201);

    const merchant = await response.json();
    assert.equal(merchant.status, "PENDING");
    assert.equal(merchant.slug, "pilot-clinic");
    assert.equal(typeof merchant.createdAt, "string");
  });

  it("answers 409 for a duplicate slug", async () => {
    const response = await api("/merchants", adminToken, { method: "POST", body: { name: "Again", slug: "pilot-clinic" } });
    assert.equal(response.status, 409);
  });

  it("rejects invalid input with per-field messages and unknown fields", async () => {
    const bad = await api("/merchants", adminToken, { method: "POST", body: { name: "x", slug: "Bad Slug" } });
    assert.equal(bad.status, 400);
    const { message } = await bad.json();
    assert.ok(Array.isArray(message));
    assert.ok(message.some((m: string) => m.startsWith("slug ")));

    const extra = await api("/merchants", adminToken, { method: "POST", body: { name: "Okay", slug: "okay-slug", status: "ACTIVE" } });
    assert.equal(extra.status, 400, "status cannot be set at creation");
  });

  it("updates profile fields but never the slug", async () => {
    const created = await (await api("/merchants", adminToken, { method: "POST", body: { name: "To Edit", slug: "to-edit" } })).json();

    const ok = await api(`/merchants/${created.id}`, adminToken, { method: "PATCH", body: { name: "Edited", legalName: "" } });
    assert.equal(ok.status, 200);
    assert.equal((await ok.json()).name, "Edited");

    const slug = await api(`/merchants/${created.id}`, adminToken, { method: "PATCH", body: { slug: "changed" } });
    assert.equal(slug.status, 400);
  });

  it("changes status through its own endpoint and rejects unknown values", async () => {
    const created = await (await api("/merchants", adminToken, { method: "POST", body: { name: "Status Test", slug: "status-test" } })).json();

    const activated = await api(`/merchants/${created.id}/status`, adminToken, { method: "PATCH", body: { status: "ACTIVE" } });
    assert.equal((await activated.json()).status, "ACTIVE");

    const invalid = await api(`/merchants/${created.id}/status`, adminToken, { method: "PATCH", body: { status: "ARCHIVED" } });
    assert.equal(invalid.status, 400);
  });

  it("returns 404 for an unknown merchant", async () => {
    assert.equal((await api("/merchants/missing", adminToken)).status, 404);
  });

  it("filters by status and exposes totals the overview relies on", async () => {
    const pending = await (await api("/merchants?status=PENDING&limit=1", adminToken)).json();
    const all = await (await api("/merchants?limit=1", adminToken)).json();
    assert.equal(pending.data.length, 1);
    assert.ok(pending.pagination.total >= 1);
    assert.ok(all.pagination.total >= pending.pagination.total);
  });

  it("refuses every merchant endpoint to MERCHANT users and anonymous callers", async () => {
    for (const [method, path] of [
      ["GET", "/merchants"],
      ["POST", "/merchants"],
      ["GET", "/merchants/any"],
      ["PATCH", "/merchants/any"],
      ["PATCH", "/merchants/any/status"],
    ] as const) {
      const body = method === "GET" ? undefined : { name: "x", slug: "xyz", status: "ACTIVE" };
      assert.equal((await api(path, merchantToken, { method, body })).status, 403, `${method} ${path} as merchant`);
      assert.equal((await api(path, null, { method, body })).status, 401, `${method} ${path} anonymous`);
    }
  });
});
