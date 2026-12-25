import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { fetchProfile, login, logout, restoreSession } from "@/lib/api/auth";
import { __resetClientForTests, apiRequest } from "@/lib/api/client";
import {
  createMerchant,
  getMerchant,
  listMerchants,
  updateMerchant,
  updateMerchantStatus,
} from "@/lib/api/merchants";
import { createPayment, getPayment, listPayments } from "@/lib/api/payments";
import { ApiError } from "@/lib/api/errors";
import { getAccessToken, setAccessToken } from "@/lib/api/token-store";

/**
 * Runs the dashboard's real API modules against a live UPP API. Skipped unless
 * UPP_CONTRACT_API_URL is set (see apps/api/test/serve-fake.ts), so the normal
 * suite never needs a server.
 *
 * Node's fetch has no cookie jar or automatic Origin header, so a small browser
 * emulation supplies both, following the cookie's Path and expiry as a browser
 * would. HttpOnly is respected by never exposing the jar to the code under test.
 */
const API = process.env.UPP_CONTRACT_API_URL;
const ORIGIN = process.env.UPP_CONTRACT_ORIGIN ?? "http://localhost:3000";
const ADMIN = {
  email: "admin@example.test",
  password: process.env.SEED_ADMIN_PASSWORD ?? "",
};
const MERCHANT = {
  email: "owner@merchant-a.example.test",
  password: process.env.SEED_MERCHANT_PASSWORD ?? "",
};

const realFetch = globalThis.fetch;
const jar = new Map<string, { value: string; path: string }>();
let refreshRequests = 0;

function browserFetch(
  input: RequestInfo | URL,
  init: RequestInit = {},
): Promise<Response> {
  const url = new URL(String(input));
  const headers = new Headers(init.headers);
  const method = (init.method ?? "GET").toUpperCase();
  const withCookies = init.credentials === "include";

  if (method !== "GET" && method !== "HEAD") headers.set("Origin", ORIGIN);
  if (url.pathname.endsWith("/auth/refresh")) refreshRequests += 1;

  if (withCookies) {
    const cookies = [...jar.entries()]
      .filter(([, cookie]) => url.pathname.startsWith(cookie.path))
      .map(([name, cookie]) => `${name}=${cookie.value}`);
    if (cookies.length) headers.set("Cookie", cookies.join("; "));
  }

  return realFetch(input, { ...init, headers }).then((response) => {
    if (withCookies) {
      for (const setCookie of response.headers.getSetCookie()) {
        const [pair, ...attributes] = setCookie
          .split(";")
          .map((part) => part.trim());
        const [name, ...rest] = pair.split("=");
        const value = rest.join("=");
        const attr = (key: string) =>
          attributes
            .find((a) => a.toLowerCase().startsWith(`${key}=`))
            ?.split("=")[1];
        const expired =
          attr("max-age") === "0" ||
          (attr("expires") &&
            new Date(attr("expires") as string).getTime() < Date.now());

        if (expired || value === "") jar.delete(name);
        else jar.set(name, { value, path: attr("path") ?? "/" });
      }
    }
    return response;
  });
}

describe.skipIf(!API)("dashboard client against a live API", () => {
  beforeAll(() => {
    process.env.NEXT_PUBLIC_API_BASE_URL = API;
    vi.stubGlobal("fetch", browserFetch);
  });
  afterAll(() => vi.unstubAllGlobals());
  // The jar persists across tests, like a browser profile. The API allows five
  // sign-ins per email and address per window, so the suite signs in once and
  // later tests restore the session from the cookie, as a page reload does.
  beforeEach(() => {
    refreshRequests = 0;
    __resetClientForTests();
  });

  async function signInAdmin() {
    await login(ADMIN.email, ADMIN.password);
    return fetchProfile();
  }

  async function signedIn() {
    const profile = await restoreSession();
    expect(profile?.role).toBe("SUPER_ADMIN");
    refreshRequests = 0;
  }

  it("signs in, stores only the access token in memory, and receives the refresh cookie", async () => {
    const profile = await signInAdmin();
    expect(profile).toMatchObject({
      role: "SUPER_ADMIN",
      email: ADMIN.email,
      merchant: null,
    });
    expect(getAccessToken()).toBeTruthy();
    expect(jar.has("upp_refresh")).toBe(true);
  });

  it("restores the session after a reload using only the cookie", async () => {
    expect(getAccessToken()).toBeNull(); // a reload loses module memory but keeps cookies
    const profile = await restoreSession();
    expect(profile?.role).toBe("SUPER_ADMIN");
    expect(getAccessToken()).toBeTruthy();
  });

  it("survives two simultaneous restores (React StrictMode) without tripping reuse detection", async () => {
    const [first, second] = await Promise.all([
      restoreSession(),
      restoreSession(),
    ]);
    expect(first?.role).toBe("SUPER_ADMIN");
    expect(second?.role).toBe("SUPER_ADMIN");
    expect(refreshRequests).toBe(1);

    // The family must still be valid afterwards.
    __resetClientForTests();
    await expect(restoreSession()).resolves.not.toBeNull();
  });

  it("transparently refreshes when the access token is rejected", async () => {
    await signedIn();
    setAccessToken("not-a-valid-token");

    const list = await listMerchants({ limit: 1 });
    expect(list.pagination.limit).toBe(1);
    expect(refreshRequests).toBe(1);
  });

  it("shares one refresh across parallel requests with an expired token", async () => {
    await signedIn();
    setAccessToken("not-a-valid-token");

    await Promise.all([
      listMerchants({ limit: 1 }),
      listMerchants({ status: "ACTIVE", limit: 1 }),
      listMerchants({ limit: 5 }),
    ]);
    expect(refreshRequests).toBe(1);
  });

  it("pages, filters, and searches merchants with the shapes the UI expects", async () => {
    await signedIn();

    const first = await listMerchants({ page: 1, limit: 10 });
    expect(first.data).toHaveLength(10);
    expect(first.pagination).toMatchObject({ page: 1, limit: 10 });
    expect(first.pagination.total).toBeGreaterThanOrEqual(23);
    expect(typeof first.data[0].createdAt).toBe("string");

    const suspended = await listMerchants({ status: "SUSPENDED", limit: 100 });
    expect(suspended.data.every((m) => m.status === "SUSPENDED")).toBe(true);

    const found = await listMerchants({ search: "seed-merchant-07" });
    expect(found.data.map((m) => m.slug)).toContain("seed-merchant-07");
  });

  it("creates, edits, and changes the status of a merchant, and maps a duplicate slug to a conflict", async () => {
    await signedIn();
    const slug = `contract-${Date.now().toString(36)}`;

    const created = await createMerchant({
      name: "Contract Merchant",
      slug,
      contactEmail: "c@example.test",
    });
    expect(created.status).toBe("PENDING");

    const renamed = await updateMerchant(created.id, {
      name: "Contract Merchant Renamed",
      legalName: "",
    });
    expect(renamed.name).toBe("Contract Merchant Renamed");

    const activated = await updateMerchantStatus(created.id, "ACTIVE");
    expect(activated.status).toBe("ACTIVE");
    expect((await getMerchant(created.id)).status).toBe("ACTIVE");

    await expect(createMerchant({ name: "Again", slug })).rejects.toMatchObject(
      { kind: "conflict" },
    );
    await expect(
      createMerchant({ name: "x", slug: "Bad Slug" }),
    ).rejects.toMatchObject({ kind: "validation" });
    await expect(getMerchant("does-not-exist")).rejects.toMatchObject({
      kind: "not_found",
    });
  });

  it("identifies the merchant and creates, replays, and retrieves payments", async () => {
    // A second browser profile: separate cookies from the admin's.
    const adminCookies = new Map(jar);
    jar.clear();
    try {
      await login(MERCHANT.email, MERCHANT.password);
    } finally {
      // Restored below after the assertions.
    }
    const profile = await fetchProfile();
    expect(profile).toMatchObject({
      role: "MERCHANT",
      merchant: { slug: "test-merchant-a", status: "ACTIVE" },
    });

    await expect(listMerchants({})).rejects.toMatchObject({
      kind: "forbidden",
    });

    const input = {
      orderReference: `CONTRACT-${Date.now().toString(36)}`,
      amount: "150000",
      currency: "IDR",
      description: "Dashboard payment contract test",
    };
    const idempotencyKey = `contract-payment-${Date.now().toString(36)}`;

    const created = await createPayment(input, idempotencyKey);
    expect(created.id).toBeTruthy();
    expect(created.replayed).toBe(false);
    expect(created).toMatchObject(input);
    expect(typeof created.amount).toBe("string");

    const replayed = await createPayment(input, idempotencyKey);
    expect(replayed.id).toBe(created.id);
    expect(replayed.replayed).toBe(true);

    await expect(
      createPayment({ ...input, amount: "200000" }, idempotencyKey),
    ).rejects.toMatchObject({ kind: "conflict" });

    const detail = await getPayment(created.id);
    expect(detail).toMatchObject({
      id: created.id,
      orderReference: input.orderReference,
      amount: input.amount,
      currency: input.currency,
    });

    const payments = await listPayments({ page: 1, limit: 100 });
    expect(payments.data.filter((p) => p.id === created.id)).toHaveLength(1);
    expect(payments.pagination.total).toBeGreaterThanOrEqual(1);

    jar.clear();
    adminCookies.forEach((cookie, name) => jar.set(name, cookie));
  });

  it("rejects bad credentials with a generic unauthorised error", async () => {
    const cookieBefore = jar.get("upp_refresh")?.value;
    const error = await login(ADMIN.email, "definitely-not-the-password").catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ kind: "unauthorized" });
    expect(jar.get("upp_refresh")?.value).toBe(cookieBefore);
  });

  it("logout revokes the session: the cookie is gone and a restore finds nothing", async () => {
    await signedIn();
    const cookieBefore = jar.get("upp_refresh")?.value;
    expect(cookieBefore).toBeTruthy();

    await expect(logout()).resolves.toEqual({ revoked: true });
    expect(jar.has("upp_refresh")).toBe(false);
    expect(getAccessToken()).toBeNull();

    await expect(restoreSession()).resolves.toBeNull();

    // Even a copy of the old cookie is useless once the family is revoked.
    jar.set("upp_refresh", {
      value: cookieBefore as string,
      path: "/api/v1/auth",
    });
    await expect(restoreSession()).resolves.toBeNull();
  });

  it("a plain request with no credentials is refused", async () => {
    await expect(
      apiRequest("/merchants", { authenticated: false }),
    ).rejects.toMatchObject({ kind: "unauthorized" });
  });
});
