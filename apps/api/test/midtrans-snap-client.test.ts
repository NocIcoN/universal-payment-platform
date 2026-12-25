import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  MidtransSnapClient,
  MidtransSnapError,
} from "../src/payments/providers/midtrans/midtrans-snap.client";

const payload = {
  transaction_details: {
    order_id: "test-order-1",
    gross_amount: 150000,
  },
};

describe("Midtrans Snap client", () => {
  it("returns the token and redirect URL from a successful response", async () => {
    const fetcher: typeof fetch = async (url, options) => {
      assert.equal(
        url,
        "https://app.sandbox.midtrans.com/snap/v1/transactions",
      );
      assert.equal(options?.method, "POST");
      assert.deepEqual(JSON.parse(String(options?.body)), payload);

      return Response.json(
        {
          token: "test-token",
          redirect_url: "https://app.sandbox.midtrans.com/example",
        },
        { status: 201 },
      );
    };

    const client = new MidtransSnapClient(fetcher);
    assert.deepEqual(await client.createTransaction(payload, "test-key"), {
      token: "test-token",
      redirectUrl: "https://app.sandbox.midtrans.com/example",
    });
  });

  it("reports provider rejection", async () => {
    const client = new MidtransSnapClient(async () =>
      Response.json({}, { status: 400 }),
    );
    await assert.rejects(
      client.createTransaction(payload, "test-key"),
      (error: unknown) =>
        error instanceof MidtransSnapError &&
        error.code === "PROVIDER_REJECTED",
    );
  });

  it("reports provider unavailability", async () => {
    const client = new MidtransSnapClient(async () =>
      Response.json({}, { status: 500 }),
    );
    await assert.rejects(
      client.createTransaction(payload, "test-key"),
      (error: unknown) =>
        error instanceof MidtransSnapError &&
        error.code === "PROVIDER_UNAVAILABLE",
    );
  });

  it("rejects an incomplete response", async () => {
    const client = new MidtransSnapClient(async () =>
      Response.json({ token: "test-token" }),
    );
    await assert.rejects(
      client.createTransaction(payload, "test-key"),
      (error: unknown) =>
        error instanceof MidtransSnapError && error.code === "INVALID_RESPONSE",
    );
  });

  it("reports a failed request", async () => {
    const client = new MidtransSnapClient(async () => {
      throw new Error("simulated timeout");
    });
    await assert.rejects(
      client.createTransaction(payload, "test-key"),
      (error: unknown) =>
        error instanceof MidtransSnapError && error.code === "REQUEST_FAILED",
    );
  });
});
