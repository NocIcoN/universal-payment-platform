import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ConflictException,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";
import {
  PaymentProvider,
  PaymentStatus,
  ProviderEnvironment,
} from "@upp/database";
import { MidtransReconciliationService } from "../src/payments/midtrans-reconciliation.service";
import {
  MidtransStatusClient,
  MidtransStatusError,
} from "../src/payments/providers/midtrans/midtrans-status.client";
import type { PaymentOutcomeService } from "../src/payments/payment-outcome.service";
import type { PrismaService } from "../src/prisma/prisma.service";

function setup(
  options: {
    missing?: boolean;
    error?: MidtransStatusError;
    transactionStatus?: string;
    grossAmount?: string;
  } = {},
) {
  const calls: { name: string; args: unknown[] }[] = [];

  const prisma = {
    paymentAttempt: {
      async findFirst(...args: unknown[]) {
        calls.push({ name: "find", args });
        if (options.missing) return null;

        return {
          id: "a1",
          providerOrderId: "p1-1",
          payment: {
            id: "p1",
            amount: 15000n,
            currency: "IDR",
            status: PaymentStatus.PENDING,
          },
        };
      },
    },
  };

  const client = {
    async getTransactionStatus(...args: unknown[]) {
      calls.push({ name: "provider", args });
      if (options.error) throw options.error;

      return {
        orderId: "p1-1",
        transactionStatus: options.transactionStatus ?? "settlement",
        grossAmount: options.grossAmount ?? "15000.00",
      };
    },
  };

  const outcomes = {
    async apply(...args: unknown[]) {
      calls.push({ name: "apply", args });
      return { applied: true, status: args[2] };
    },
  };

  const service = new MidtransReconciliationService(
    prisma as unknown as PrismaService,
    client as unknown as MidtransStatusClient,
    outcomes as unknown as PaymentOutcomeService,
  );

  return { service, calls };
}

describe("Midtrans reconciliation", () => {
  it("applies settlement to the merchant's sandbox attempt", async () => {
    const { service, calls } = setup();

    const result = await service.reconcile("m1", "p1", "test-key");

    assert.deepEqual(result, {
      paymentId: "p1",
      attemptId: "a1",
      found: true,
      applied: true,
      status: PaymentStatus.SUCCEEDED,
    });

    assert.deepEqual(calls[0].args, [
      {
        where: {
          paymentId: "p1",
          provider: PaymentProvider.MIDTRANS,
          environment: ProviderEnvironment.SANDBOX,
          payment: { merchantId: "m1" },
        },
        orderBy: { attemptNumber: "desc" },
        include: { payment: true },
      },
    ]);

    assert.deepEqual(calls[1].args, ["p1-1", "test-key"]);
    assert.deepEqual(calls[2].args, ["m1", "a1", PaymentStatus.SUCCEEDED]);
  });

  it("maps pending without marking payment successful", async () => {
    const { service, calls } = setup({ transactionStatus: "pending" });

    await service.reconcile("m1", "p1", "test-key");

    assert.deepEqual(calls[2].args, ["m1", "a1", PaymentStatus.PENDING]);
  });

  it("does not apply an outcome when the provider returns 404", async () => {
    const { service, calls } = setup({
      error: new MidtransStatusError("NOT_FOUND"),
    });

    const result = await service.reconcile("m1", "p1", "test-key");

    assert.equal(result.found, false);
    assert.equal(result.applied, false);
    assert.equal(result.status, PaymentStatus.PENDING);
    assert.equal(calls.length, 2);
  });

  it("rejects a missing merchant-scoped attempt", async () => {
    const { service, calls } = setup({ missing: true });

    await assert.rejects(
      service.reconcile("m1", "p1", "test-key"),
      NotFoundException,
    );

    assert.equal(calls.length, 1);
  });

  it("rejects a mismatched amount", async () => {
    const { service, calls } = setup({ grossAmount: "14999.00" });

    await assert.rejects(
      service.reconcile("m1", "p1", "test-key"),
      ConflictException,
    );

    assert.equal(calls.length, 2);
  });

  it("rejects a fractional IDR amount", async () => {
    const { service, calls } = setup({ grossAmount: "15000.01" });

    await assert.rejects(
      service.reconcile("m1", "p1", "test-key"),
      ConflictException,
    );

    assert.equal(calls.length, 2);
  });

  it("does not apply an outcome when the provider is unavailable", async () => {
    const { service, calls } = setup({
      error: new MidtransStatusError("PROVIDER_UNAVAILABLE"),
    });

    await assert.rejects(
      service.reconcile("m1", "p1", "test-key"),
      ServiceUnavailableException,
    );

    assert.equal(calls.length, 2);
  });

  it("rejects an empty server key before accessing the database", async () => {
    const { service, calls } = setup();

    await assert.rejects(
      service.reconcile("m1", "p1", ""),
      ServiceUnavailableException,
    );

    assert.equal(calls.length, 0);
  });
});
