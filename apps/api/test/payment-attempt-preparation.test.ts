import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ConflictException, NotFoundException } from "@nestjs/common";
import { PaymentAttemptStatus, PaymentProvider, PaymentStatus, ProviderEnvironment } from "@upp/database";
import { PaymentAttemptService } from "../src/payments/payment-attempt.service";
import type { PrismaService } from "../src/prisma/prisma.service";

function setup(payment: Record<string, unknown> | null) {
  let stored: Record<string, unknown> | undefined;
  let lookup: unknown;
  const prisma = {
    payment: {
      async findFirst(args: unknown) {
        lookup = args;
        return payment;
      },
    },
    paymentAttempt: {
      async upsert(args: { create: Record<string, unknown> }) {
        stored ??= { id: "attempt-1", ...args.create };
        return stored;
      },
    },
  };
  return {
    service: new PaymentAttemptService(prisma as unknown as PrismaService),
    lookup: () => lookup,
  };
}

describe("payment attempt preparation", () => {
  it("reuses the initial sandbox attempt for the same payment", async () => {
    const { service, lookup } = setup({ id: "pay1", status: PaymentStatus.PENDING, currency: "IDR" });
    const first = await service.prepareMidtransSandbox("merchant1", "pay1");
    const second = await service.prepareMidtransSandbox("merchant1", "pay1");
    assert.deepEqual(lookup(), { where: { id: "pay1", merchantId: "merchant1" } });
    assert.deepEqual(first, second);
    assert.equal(first.provider, PaymentProvider.MIDTRANS);
    assert.equal(first.environment, ProviderEnvironment.SANDBOX);
    assert.equal(first.status, PaymentAttemptStatus.CREATED);
    assert.equal(first.providerOrderId, "pay1-1");
  });

  it("rejects missing payments", async () => {
    await assert.rejects(setup(null).service.prepareMidtransSandbox("m", "p"), NotFoundException);
  });

  it("rejects non-pending or non-IDR payments", async () => {
    for (const payment of [
      { id: "p", status: PaymentStatus.SUCCEEDED, currency: "IDR" },
      { id: "p", status: PaymentStatus.PENDING, currency: "USD" },
    ]) {
      await assert.rejects(setup(payment).service.prepareMidtransSandbox("m", "p"), ConflictException);
    }
  });
});
