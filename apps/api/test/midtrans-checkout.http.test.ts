import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import {
  createTestApp,
  CSRF_HEADERS,
  type TestContext,
} from "./helpers/test-app";
import { ProviderConfigService } from "../src/payments/provider-config.service";
import { MidtransSandboxService } from "../src/payments/midtrans-sandbox.service";
import { MidtransReconciliationService } from "../src/payments/midtrans-reconciliation.service";

let ctx: TestContext;
let merchantToken: string;

const checkoutCalls: string[][] = [];
const reconcileCalls: string[][] = [];

before(async () => {
  ctx = await createTestApp(
    {},
    {
      configureModule(builder) {
        builder.overrideProvider(ProviderConfigService).useValue({
          getMidtransSandboxServerKey: async () => "test-server-key",
        });

        builder.overrideProvider(MidtransSandboxService).useValue({
          createTransaction: async (
            merchantId: string,
            paymentId: string,
            serverKey: string,
          ) => {
            checkoutCalls.push([merchantId, paymentId, serverKey]);

            return {
              paymentId,
              attemptId: "test-attempt-001",
              token: "test-snap-token",
              redirectUrl: "https://example.test/snap",
            };
          },
        });

        builder.overrideProvider(MidtransReconciliationService).useValue({
          reconcile: async (
            merchantId: string,
            paymentId: string,
            serverKey: string,
          ) => {
            reconcileCalls.push([merchantId, paymentId, serverKey]);

            return {
              paymentId,
              attemptId: "test-attempt-001",
              found: true,
              applied: true,
              status: "PAID",
            };
          },
        });
      },
    },
  );

  const login = await fetch(`${ctx.baseUrl}/auth/login`, {
    method: "POST",
    headers: CSRF_HEADERS,
    body: JSON.stringify({
      email: ctx.accounts.merchant.email,
      password: ctx.accounts.merchant.password,
    }),
  });

  assert.equal(login.status, 200);
  merchantToken = (await login.json()).accessToken;
});

after(async () => {
  if (ctx) await ctx.close();
});

describe("Midtrans checkout HTTP contract", () => {
  it("forwards checkout and reconciliation to the payment services", async () => {
    const headers = {
      Authorization: `Bearer ${merchantToken}`,
      "Content-Type": "application/json",
    };

    const created = await fetch(`${ctx.baseUrl}/payments`, {
      method: "POST",
      headers: {
        ...headers,
        "Idempotency-Key": "midtrans-http-001",
      },
      body: JSON.stringify({
        orderReference: "ORDER-MIDTRANS-HTTP-001",
        amount: "150000",
        currency: "IDR",
        description: "Midtrans checkout HTTP test",
      }),
    });

    assert.equal(created.status, 201);
    const payment = await created.json();

    const checkout = await fetch(
      `${ctx.baseUrl}/payments/${payment.id}/checkout`,
      { method: "POST", headers },
    );

    assert.equal(checkout.status, 201);
    assert.deepEqual(await checkout.json(), {
      paymentId: payment.id,
      attemptId: "test-attempt-001",
      token: "test-snap-token",
      redirectUrl: "https://example.test/snap",
    });

    assert.deepEqual(checkoutCalls, [
      [ctx.accounts.merchant.merchantId, payment.id, "test-server-key"],
    ]);

    const reconciliation = await fetch(
      `${ctx.baseUrl}/payments/${payment.id}/reconcile`,
      { method: "POST", headers },
    );

    assert.equal(reconciliation.status, 201);
    assert.deepEqual(await reconciliation.json(), {
      paymentId: payment.id,
      attemptId: "test-attempt-001",
      found: true,
      applied: true,
      status: "PAID",
    });

    assert.deepEqual(reconcileCalls, [
      [ctx.accounts.merchant.merchantId, payment.id, "test-server-key"],
    ]);
  });
});
