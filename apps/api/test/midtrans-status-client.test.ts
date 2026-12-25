import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  MidtransStatusClient,
  MidtransStatusError,
} from "../src/payments/providers/midtrans/midtrans-status.client";

function mockFetch(
  handler: (url: string, init?: RequestInit) => Response | Promise<Response>,
): typeof fetch {
  return (async (input, init) => handler(String(input), init)) as typeof fetch;
}

describe("Midtrans status client", () => {
  it("reads a matching transaction status", async () => {
    const client = new MidtransStatusClient(
      mockFetch((url, init) => {
        assert.equal(url, "https://api.sandbox.midtrans.com/v2/order-1/status");
        assert.equal(init?.method, "GET");

        return Response.json({
          order_id: "order-1",
          transaction_status: "settlement",
          transaction_id: "tx-1",
          fraud_status: "accept",
          status_code: "200",
          gross_amount: "150000.00",
        });
      }),
    );

    assert.deepEqual(await client.getTransactionStatus("order-1", "test-key"), {
      orderId: "order-1",
      transactionStatus: "settlement",
      transactionId: "tx-1",
      fraudStatus: "accept",
      statusCode: "200",
      grossAmount: "150000.00",
    });
  });

  it("distinguishes a missing transaction", async () => {
    const client = new MidtransStatusClient(
      mockFetch(() => new Response(null, { status: 404 })),
    );

    await assert.rejects(
      client.getTransactionStatus("order-1", "test-key"),
      (error: unknown) =>
        error instanceof MidtransStatusError && error.code === "NOT_FOUND",
    );
  });

  it("rejects a response for a different order", async () => {
    const client = new MidtransStatusClient(
      mockFetch(() =>
        Response.json({
          order_id: "other-order",
          transaction_status: "settlement",
        }),
      ),
    );

    await assert.rejects(
      client.getTransactionStatus("order-1", "test-key"),
      (error: unknown) =>
        error instanceof MidtransStatusError &&
        error.code === "INVALID_RESPONSE",
    );
  });

  it("rejects an incomplete response", async () => {
    const client = new MidtransStatusClient(
      mockFetch(() => Response.json({ order_id: "order-1" })),
    );

    await assert.rejects(
      client.getTransactionStatus("order-1", "test-key"),
      (error: unknown) =>
        error instanceof MidtransStatusError &&
        error.code === "INVALID_RESPONSE",
    );
  });

  it("reports provider unavailability", async () => {
    const client = new MidtransStatusClient(
      mockFetch(() => new Response(null, { status: 503 })),
    );

    await assert.rejects(
      client.getTransactionStatus("order-1", "test-key"),
      (error: unknown) =>
        error instanceof MidtransStatusError &&
        error.code === "PROVIDER_UNAVAILABLE",
    );
  });

  it("reports request failures", async () => {
    const client = new MidtransStatusClient(
      mockFetch(() => {
        throw new Error("network failure");
      }),
    );

    await assert.rejects(
      client.getTransactionStatus("order-1", "test-key"),
      (error: unknown) =>
        error instanceof MidtransStatusError && error.code === "REQUEST_FAILED",
    );
  });
});
