import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ConflictException, NotFoundException } from "@nestjs/common";
import { PaymentAttemptStatus, PaymentStatus } from "@upp/database";
import { PaymentOutcomeService } from "../src/payments/payment-outcome.service";
import type { PrismaService } from "../src/prisma/prisma.service";

function setup(
  status: PaymentStatus | null,
  updateCount = 1,
  attemptStatus: PaymentAttemptStatus = PaymentAttemptStatus.UNKNOWN,
) {
  const calls: { name: string; args: any }[] = [];
  const tx = {
    paymentAttempt: {
      async findFirst(args: unknown) {
        calls.push({ name: "find", args });
        return status === null
          ? null
          : {
              id: "a1",
              paymentId: "p1",
              status: attemptStatus,
              payment: { status },
            };
      },
      async update(args: unknown) {
        calls.push({ name: "attempt", args });
      },
      async updateMany(args: unknown) {
        calls.push({ name: "attemptMany", args });
        return { count: updateCount };
      },
    },
    payment: {
      async updateMany(args: unknown) {
        calls.push({ name: "payment", args });
        return { count: updateCount };
      },
    },
  };
  const prisma = {
    async $transaction(fn: (transaction: typeof tx) => Promise<unknown>) {
      return fn(tx);
    },
  };
  return {
    service: new PaymentOutcomeService(prisma as unknown as PrismaService),
    calls,
  };
}

describe("payment outcome persistence", () => {
  it("ignores duplicate outcomes without writing again", async () => {
    const { service, calls } = setup(PaymentStatus.SUCCEEDED);

    const result = await service.apply("m1", "a1", PaymentStatus.SUCCEEDED);

    assert.deepEqual(result, {
      applied: false,
      status: PaymentStatus.SUCCEEDED,
    });

    assert.equal(calls.length, 1);
    assert.equal(calls[0].name, "find");
  });

  it("does not overwrite a terminal status", async () => {
    const { service, calls } = setup(PaymentStatus.SUCCEEDED);
    assert.deepEqual(await service.apply("m1", "a1", PaymentStatus.PENDING), {
      applied: false,
      status: PaymentStatus.SUCCEEDED,
    });
    assert.equal(calls.length, 1);
  });

  it("rejects missing attempts and concurrent changes", async () => {
    await assert.rejects(
      setup(null).service.apply("m", "a", PaymentStatus.SUCCEEDED),
      NotFoundException,
    );
    const { service, calls } = setup(PaymentStatus.PENDING, 0);
    await assert.rejects(
      service.apply("m", "a", PaymentStatus.SUCCEEDED),
      ConflictException,
    );
    assert.equal(calls.length, 2);
  });

  it("updates payment and attempt for a successful outcome", async () => {
    const { service, calls } = setup(PaymentStatus.PENDING);

    const result = await service.apply("m1", "a1", PaymentStatus.SUCCEEDED);

    assert.deepEqual(result, {
      applied: true,
      status: PaymentStatus.SUCCEEDED,
    });

    assert.deepEqual(calls[0].args.where, {
      id: "a1",
      payment: { merchantId: "m1" },
    });

    assert.equal(calls[1].args.where.status, PaymentStatus.PENDING);
    assert.ok(calls[1].args.data.paidAt instanceof Date);
    assert.equal(calls[2].args.data.status, PaymentAttemptStatus.SUCCEEDED);
  });
});

describe("payment attempt reconciliation", () => {
  it("synchronizes an unknown attempt to pending without rewriting payment", async () => {
    const { service, calls } = setup(
      PaymentStatus.PENDING,
      1,
      PaymentAttemptStatus.UNKNOWN,
    );

    const result = await service.apply("m1", "a1", PaymentStatus.PENDING);

    assert.deepEqual(result, {
      applied: true,
      status: PaymentStatus.PENDING,
    });

    assert.equal(calls.length, 2);
    assert.equal(calls[1].name, "attemptMany");
    assert.deepEqual(calls[1].args.where, {
      id: "a1",
      status: PaymentAttemptStatus.UNKNOWN,
      payment: {
        merchantId: "m1",
        status: PaymentStatus.PENDING,
      },
    });
    assert.deepEqual(calls[1].args.data, {
      status: PaymentAttemptStatus.PENDING,
    });
  });

  it("does not rewrite an already pending attempt", async () => {
    const { service, calls } = setup(
      PaymentStatus.PENDING,
      1,
      PaymentAttemptStatus.PENDING,
    );

    assert.deepEqual(await service.apply("m1", "a1", PaymentStatus.PENDING), {
      applied: false,
      status: PaymentStatus.PENDING,
    });

    assert.equal(calls.length, 1);
  });

  it("does not overwrite an attempt changed concurrently", async () => {
    const { service, calls } = setup(PaymentStatus.PENDING, 0);

    assert.deepEqual(await service.apply("m1", "a1", PaymentStatus.PENDING), {
      applied: false,
      status: PaymentStatus.PENDING,
    });

    assert.equal(calls[1].name, "attemptMany");
  });

  it("does not treat an unknown provider outcome as a failure", async () => {
    const { service, calls } = setup(PaymentStatus.PENDING);

    assert.deepEqual(await service.apply("m1", "a1", PaymentStatus.UNKNOWN), {
      applied: false,
      status: PaymentStatus.PENDING,
    });

    assert.equal(calls.length, 1);
  });
});
