import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ConflictException, NotFoundException } from "@nestjs/common";
import { PaymentAttemptStatus } from "@upp/database";
import { MidtransSnapPreparationService } from "../src/payments/midtrans-snap-preparation.service";
import type { PaymentAttemptService } from "../src/payments/payment-attempt.service";
import type { PaymentService } from "../src/payments/payment.service";

describe("Midtrans Snap preparation", () => {
  it("builds a payload from the stored payment and reserved attempt", async () => {
    const calls: unknown[][] = [];
    const payments = {
      async findOne(...args: unknown[]) {
        calls.push(args);
        return { amount: BigInt(150000), currency: "IDR" };
      },
    };
    const attempts = {
      async prepareMidtransSandbox(...args: unknown[]) {
        calls.push(args);
        return {
          id: "a1",
          providerOrderId: "p1-1",
          status: PaymentAttemptStatus.CREATED,
          snapToken: null,
          snapRedirectUrl: null,
        };
      },
    };
    const service = new MidtransSnapPreparationService(
      payments as unknown as PaymentService,
      attempts as unknown as PaymentAttemptService,
    );
    assert.deepEqual(await service.prepare("m1", "p1"), {
      attemptId: "a1",
      status: PaymentAttemptStatus.CREATED,
      snapToken: null,
      snapRedirectUrl: null,
      payload: {
        transaction_details: { order_id: "p1-1", gross_amount: 150000 },
      },
    });
    assert.deepEqual(calls, [
      ["m1", "p1"],
      ["m1", "p1"],
    ]);
  });

  it("does not reserve an attempt when the payment is missing", async () => {
    let reserved = false;
    const payments = {
      async findOne() {
        throw new NotFoundException();
      },
    };
    const attempts = {
      async prepareMidtransSandbox() {
        reserved = true;
      },
    };
    const service = new MidtransSnapPreparationService(
      payments as unknown as PaymentService,
      attempts as unknown as PaymentAttemptService,
    );
    await assert.rejects(service.prepare("m1", "p1"), NotFoundException);
    assert.equal(reserved, false);
  });

  it("rejects an attempt without a provider order ID", async () => {
    const payments = {
      async findOne() {
        return { amount: BigInt(1), currency: "IDR" };
      },
    };
    const attempts = {
      async prepareMidtransSandbox() {
        return {
          id: "a1",
          providerOrderId: null,
          status: PaymentAttemptStatus.CREATED,
          snapToken: null,
          snapRedirectUrl: null,
        };
      },
    };
    const service = new MidtransSnapPreparationService(
      payments as unknown as PaymentService,
      attempts as unknown as PaymentAttemptService,
    );
    await assert.rejects(service.prepare("m1", "p1"), ConflictException);
  });
});
