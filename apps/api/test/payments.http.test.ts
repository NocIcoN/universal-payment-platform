import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import {
  CSRF_HEADERS,
  createTestApp,
  type TestContext,
} from "./helpers/test-app";

let ctx: TestContext;
let adminToken: string;
let merchantToken: string;
let merchantBToken: string;

const api = (
  path: string,
  token: string | null,
  init: {
    method?: string;
    body?: unknown;
    idempotencyKey?: string;
  } = {},
) =>
  fetch(`${ctx.baseUrl}${path}`, {
    method: init.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init.idempotencyKey
        ? { "Idempotency-Key": init.idempotencyKey }
        : {}),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });

async function signIn(account: {
  email: string;
  password: string;
}): Promise<string> {
  const response = await fetch(`${ctx.baseUrl}/auth/login`, {
    method: "POST",
    headers: CSRF_HEADERS,
    body: JSON.stringify({
      email: account.email,
      password: account.password,
    }),
  });

  assert.equal(response.status, 200);
  return (await response.json()).accessToken;
}

function paymentPayload(overrides: Record<string, unknown> = {}) {
  return {
    orderReference: "ORDER-TEST-001",
    amount: "150000",
    currency: "IDR",
    description: "Payment integration test",
    metadata: {
      source: "automated-test",
      campaign: "pilot",
    },
    ...overrides,
  };
}

before(async () => {
  ctx = await createTestApp();

  adminToken = await signIn(ctx.accounts.admin);
  merchantToken = await signIn(ctx.accounts.merchant);
  merchantBToken = await signIn(ctx.accounts.merchantB);
});

after(async () => {
  await ctx.close();
});

describe("Payment API", () => {
  describe("POST /payments", () => {
    it("creates a payment and returns amount as a string", async () => {
      const response = await api("/payments", merchantToken, {
        method: "POST",
        idempotencyKey: "payment-create-001",
        body: paymentPayload(),
      });

      assert.equal(response.status, 201);

      const payment = await response.json();

      assert.equal(typeof payment.id, "string");
      assert.equal(payment.orderReference, "ORDER-TEST-001");
      assert.equal(payment.amount, "150000");
      assert.equal(payment.currency, "IDR");
      assert.equal(payment.status, "PENDING");
      assert.equal(payment.replayed, false);
      assert.equal(payment.merchantId, ctx.accounts.merchant.merchantId);
    });

    it("replays an identical request with HTTP 200 and the same payment", async () => {
      const payload = paymentPayload();

      const first = await api("/payments", merchantToken, {
        method: "POST",
        idempotencyKey: "payment-replay-001",
        body: payload,
      });

      const firstPayment = await first.json();

      const replay = await api("/payments", merchantToken, {
        method: "POST",
        idempotencyKey: "payment-replay-001",
        body: payload,
      });

      assert.equal(first.status, 201);
      assert.equal(replay.status, 200);

      const replayPayment = await replay.json();

      assert.equal(replayPayment.id, firstPayment.id);
      assert.equal(replayPayment.replayed, true);
      assert.equal(replayPayment.amount, "150000");
    });

    it("treats metadata with different key order as the same request", async () => {
      const first = await api("/payments", merchantToken, {
        method: "POST",
        idempotencyKey: "payment-metadata-order-001",
        body: paymentPayload({
          metadata: {
            alpha: "one",
            beta: "two",
          },
        }),
      });

      const firstPayment = await first.json();

      const replay = await api("/payments", merchantToken, {
        method: "POST",
        idempotencyKey: "payment-metadata-order-001",
        body: paymentPayload({
          metadata: {
            beta: "two",
            alpha: "one",
          },
        }),
      });

      assert.equal(first.status, 201);
      assert.equal(replay.status, 200);

      const replayPayment = await replay.json();

      assert.equal(replayPayment.id, firstPayment.id);
      assert.equal(replayPayment.replayed, true);
    });

    it("returns HTTP 409 when an idempotency key is reused with a different payload", async () => {
      const first = await api("/payments", merchantToken, {
        method: "POST",
        idempotencyKey: "payment-conflict-001",
        body: paymentPayload(),
      });

      assert.equal(first.status, 201);

      const conflict = await api("/payments", merchantToken, {
        method: "POST",
        idempotencyKey: "payment-conflict-001",
        body: paymentPayload({ amount: "200000" }),
      });

      assert.equal(conflict.status, 409);
    });

    it("requires an Idempotency-Key header", async () => {
      const response = await api("/payments", merchantToken, {
        method: "POST",
        body: paymentPayload(),
      });

      assert.equal(response.status, 400);
    });

    // it("rejects an idempotency key with surrounding whitespace", async () => {
    //   const response = await api("/payments", merchantToken, {
    //     method: "POST",
    //     idempotencyKey: " invalid-key ",
    //     body: paymentPayload(),
    //   });

    //   assert.equal(response.status, 400);
    // });

    it("rejects a merchantId supplied in the request body", async () => {
      const response = await api("/payments", merchantToken, {
        method: "POST",
        idempotencyKey: "payment-extra-field-001",
        body: paymentPayload({
          merchantId: ctx.accounts.merchantB.merchantId,
        }),
      });

      assert.equal(response.status, 400);
    });

    it("rejects invalid amounts and currencies", async () => {
      const invalidPayloads = [
        { amount: "0" },
        { amount: "-1000" },
        { amount: "100.50" },
        { amount: "1000000000000000000" },
        { amount: 150000 },
        { currency: "idr" },
        { currency: "IDRR" },
      ];

      for (const [index, override] of invalidPayloads.entries()) {
        const response = await api("/payments", merchantToken, {
          method: "POST",
          idempotencyKey: `payment-invalid-${index}-001`,
          body: paymentPayload(override),
        });

        assert.equal(
          response.status,
          400,
          `Invalid payload ${JSON.stringify(override)} should be rejected`,
        );
      }
    });

    it("rejects a SUPER_ADMIN user", async () => {
      const response = await api("/payments", adminToken, {
        method: "POST",
        idempotencyKey: "payment-admin-001",
        body: paymentPayload(),
      });

      assert.equal(response.status, 403);
    });

    it("rejects anonymous requests", async () => {
      const response = await api("/payments", null, {
        method: "POST",
        idempotencyKey: "payment-anonymous-001",
        body: paymentPayload(),
      });

      assert.equal(response.status, 401);
    });
  });

  describe("GET /payments", () => {
    it("returns only payments belonging to the authenticated merchant", async () => {
      const merchantAPayment = await api("/payments", merchantToken, {
        method: "POST",
        idempotencyKey: "payment-list-a-001",
        body: paymentPayload({
          orderReference: "ORDER-LIST-A",
        }),
      });

      const merchantBPayment = await api("/payments", merchantBToken, {
        method: "POST",
        idempotencyKey: "payment-list-b-001",
        body: paymentPayload({
          orderReference: "ORDER-LIST-B",
        }),
      });

      assert.equal(merchantAPayment.status, 201);
      assert.equal(merchantBPayment.status, 201);

      const response = await api("/payments?limit=100", merchantToken);
      assert.equal(response.status, 200);

      const result = await response.json();

      assert.ok(Array.isArray(result.data));
      assert.ok(result.data.length > 0);
      assert.ok(
        result.data.every(
          (payment: { merchantId: string }) =>
            payment.merchantId === ctx.accounts.merchant.merchantId,
        ),
      );

      assert.ok(
        !result.data.some(
          (payment: { orderReference: string }) =>
            payment.orderReference === "ORDER-LIST-B",
        ),
      );
    });

    it("supports pagination and status filtering", async () => {
      const response = await api(
        "/payments?page=1&limit=2&status=PENDING",
        merchantToken,
      );

      assert.equal(response.status, 200);

      const result = await response.json();

      assert.ok(result.data.length <= 2);
      assert.equal(result.pagination.page, 1);
      assert.equal(result.pagination.limit, 2);
      assert.ok(typeof result.pagination.total === "number");

      assert.ok(
        result.data.every(
          (payment: { status: string }) => payment.status === "PENDING",
        ),
      );
    });

    it("rejects invalid pagination parameters", async () => {
      const response = await api("/payments?page=0&limit=500", merchantToken);

      assert.equal(response.status, 400);
    });

    it("rejects fractional pagination parameters", async () => {
      for (const query of ["page=1.5", "limit=2.5"]) {
        const response = await api(`/payments?${query}`, merchantToken);
        assert.equal(response.status, 400);
      }
    });

    it("rejects an invalid payment status", async () => {
      const response = await api("/payments?status=INVALID", merchantToken);

      assert.equal(response.status, 400);
    });

    it("rejects anonymous requests", async () => {
      const response = await api("/payments", null);

      assert.equal(response.status, 401);
    });

    it("rejects SUPER_ADMIN requests", async () => {
      const response = await api("/payments", adminToken);

      assert.equal(response.status, 403);
    });
  });

  describe("GET /payments/:id", () => {
    it("returns a payment belonging to the authenticated merchant", async () => {
      const created = await api("/payments", merchantToken, {
        method: "POST",
        idempotencyKey: "payment-detail-001",
        body: paymentPayload({
          orderReference: "ORDER-DETAIL-001",
        }),
      });

      const payment = await created.json();

      const response = await api(`/payments/${payment.id}`, merchantToken);

      assert.equal(response.status, 200);

      const detail = await response.json();

      assert.equal(detail.id, payment.id);
      assert.equal(detail.amount, "150000");
      assert.equal(detail.merchantId, ctx.accounts.merchant.merchantId);
    });

    it("returns 404 when another merchant tries to access the payment", async () => {
      const created = await api("/payments", merchantBToken, {
        method: "POST",
        idempotencyKey: "payment-isolation-001",
        body: paymentPayload({
          orderReference: "ORDER-ISOLATION-001",
        }),
      });

      const payment = await created.json();

      const response = await api(`/payments/${payment.id}`, merchantToken);

      assert.equal(response.status, 404);
    });

    it("returns 404 for an unknown payment", async () => {
      const response = await api(
        "/payments/non-existent-payment",
        merchantToken,
      );

      assert.equal(response.status, 404);
    });

    it("rejects anonymous requests", async () => {
      const response = await api("/payments/non-existent-payment", null);

      assert.equal(response.status, 401);
    });

    it("rejects SUPER_ADMIN requests", async () => {
      const response = await api("/payments/non-existent-payment", adminToken);

      assert.equal(response.status, 403);
    });
  });

  describe("CORS", () => {
    it("allows Idempotency-Key in the dashboard preflight request", async () => {
      const response = await fetch(`${ctx.baseUrl}/payments`, {
        method: "OPTIONS",
        headers: {
          Origin: "http://localhost:3000",
          "Access-Control-Request-Method": "POST",
          "Access-Control-Request-Headers":
            "authorization,content-type,idempotency-key,x-requested-with",
        },
      });

      assert.equal(response.status, 204);

      const allowedHeaders =
        response.headers.get("access-control-allow-headers") ?? "";

      assert.match(allowedHeaders.toLowerCase(), /idempotency-key/);
    });
  });
});
