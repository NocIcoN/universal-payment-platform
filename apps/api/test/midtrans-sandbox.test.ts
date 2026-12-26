import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { ConflictException, ServiceUnavailableException } from "@nestjs/common";
import { PaymentAttemptStatus } from "@upp/database";
import { MidtransSandboxService } from "../src/payments/midtrans-sandbox.service";
import type { MidtransSnapPreparationService } from "../src/payments/midtrans-snap-preparation.service";
import type { PaymentAttemptService } from "../src/payments/payment-attempt.service";
import {
  MidtransSnapClient,
  MidtransSnapError,
} from "../src/payments/providers/midtrans/midtrans-snap.client";

const payload = {
  transaction_details: {
    order_id: "payment-1-1",
    gross_amount: 150000,
  },
};

function setup(
  options: {
    claimFails?: boolean;
    providerFails?: boolean;
    existingPending?: boolean;
    existingUnknown?: boolean;
  } = {},
) {
  const events: string[] = [];

  const preparation = {
    async prepare(merchantId: string, paymentId: string) {
      assert.equal(merchantId, "merchant-1");
      assert.equal(paymentId, "payment-1");
      events.push("prepare");
      return {
        attemptId: "attempt-1",
        payload,
        status: options.existingPending
          ? PaymentAttemptStatus.PENDING
          : options.existingUnknown
            ? PaymentAttemptStatus.UNKNOWN
            : PaymentAttemptStatus.CREATED,
        snapToken: options.existingPending ? "saved-token" : null,
        snapRedirectUrl: options.existingPending
          ? "https://example.com/saved-checkout"
          : null,
      };
    },
  } as unknown as MidtransSnapPreparationService;

  const attempts = {
    async claimMidtransSandbox(merchantId: string, attemptId: string) {
      assert.equal(merchantId, "merchant-1");
      assert.equal(attemptId, "attempt-1");
      events.push("claim");
      if (options.claimFails) {
        throw new ConflictException("Attempt already claimed");
      }
    },
    async completeMidtransSandboxRequest(
      merchantId: string,
      attemptId: string,
      token: string,
      redirectUrl: string,
    ) {
      assert.equal(merchantId, "merchant-1");
      assert.equal(attemptId, "attempt-1");
      assert.equal(token, "test-token");
      assert.equal(redirectUrl, "https://example.com/checkout");
      events.push("complete:PENDING");
    },
    async finishMidtransSandboxRequest(
      merchantId: string,
      attemptId: string,
      outcome: string,
      failureCode?: string,
    ) {
      assert.equal(merchantId, "merchant-1");
      assert.equal(attemptId, "attempt-1");
      events.push(`finish:${outcome}:${failureCode ?? "none"}`);
    },
  } as unknown as PaymentAttemptService;

  const client = {
    async createTransaction(input: typeof payload, key: string) {
      assert.deepEqual(input, payload);
      assert.equal(key, "sandbox-test-key");
      events.push("provider");
      if (options.providerFails) {
        throw new MidtransSnapError("REQUEST_FAILED");
      }
      return {
        token: "test-token",
        redirectUrl: "https://example.com/checkout",
      };
    },
  } as unknown as MidtransSnapClient;

  return {
    events,
    service: new MidtransSandboxService(preparation, attempts, client),
  };
}

describe("Midtrans sandbox orchestration", () => {
  it("returns the Snap result and records a pending attempt", async () => {
    const { service, events } = setup();

    const result = await service.createTransaction(
      "merchant-1",
      "payment-1",
      "sandbox-test-key",
    );

    assert.deepEqual(result, {
      paymentId: "payment-1",
      attemptId: "attempt-1",
      token: "test-token",
      redirectUrl: "https://example.com/checkout",
    });

    assert.deepEqual(events, [
      "prepare",
      "claim",
      "provider",
      "complete:PENDING",
    ]);
  });

  it("records an unknown outcome when the provider request fails", async () => {
    const { service, events } = setup({ providerFails: true });

    await assert.rejects(
      service.createTransaction("merchant-1", "payment-1", "sandbox-test-key"),
      ServiceUnavailableException,
    );

    assert.deepEqual(events, [
      "prepare",
      "claim",
      "provider",
      "finish:UNKNOWN:REQUEST_FAILED",
    ]);
  });

  it("does not call the provider if the attempt cannot be claimed", async () => {
    const { service, events } = setup({ claimFails: true });

    await assert.rejects(
      service.createTransaction("merchant-1", "payment-1", "sandbox-test-key"),
      ConflictException,
    );

    assert.deepEqual(events, ["prepare", "claim"]);
  });

  it("reuses a previously persisted Snap result without calling the provider", async () => {
    const { service, events } = setup({ existingPending: true });

    const result = await service.createTransaction(
      "merchant-1",
      "payment-1",
      "sandbox-test-key",
    );

    assert.deepEqual(result, {
      paymentId: "payment-1",
      attemptId: "attempt-1",
      token: "saved-token",
      redirectUrl: "https://example.com/saved-checkout",
    });
    assert.deepEqual(events, ["prepare"]);
  });

  it("does not create another provider transaction for an UNKNOWN attempt", async () => {
    const { service, events } = setup({ existingUnknown: true });

    await assert.rejects(
      service.createTransaction("merchant-1", "payment-1", "sandbox-test-key"),
      ConflictException,
    );

    assert.deepEqual(events, ["prepare"]);
  });

  it("does not prepare a transaction without a server key", async () => {
    const { service, events } = setup();

    await assert.rejects(
      service.createTransaction("merchant-1", "payment-1", " "),
      ServiceUnavailableException,
    );

    assert.deepEqual(events, []);
  });
});
