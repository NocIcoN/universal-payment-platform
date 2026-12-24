import { strict as assert } from "node:assert";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { ConflictException } from "@nestjs/common";
import { PaymentStatus } from "@upp/database";
import * as dotenv from "dotenv";

import { PaymentService } from "../src/payments/payment.service";
import { PrismaService } from "../src/prisma/prisma.service";

function getTestDatabaseUrl(): string {
  const env = dotenv.parse(
    readFileSync(resolve(__dirname, "../../../.env.test")),
  );

  const databaseUrl = env.TEST_DATABASE_URL;

  if (!databaseUrl) {
    throw new Error("TEST_DATABASE_URL is required");
  }

  const url = new URL(databaseUrl);

  if (
    !["postgresql:", "postgres:"].includes(url.protocol) ||
    !["localhost", "127.0.0.1"].includes(url.hostname) ||
    (url.port || "5432") !== "5432" ||
    url.pathname !== "/upp_test"
  ) {
    throw new Error("Integration test requires local upp_test");
  }

  return databaseUrl;
}

test("payment idempotency with real PostgreSQL", async (t) => {
  const databaseUrl = getTestDatabaseUrl();

  const prisma = new PrismaService({
    datasources: {
      db: { url: databaseUrl },
    },
  });

  const service = new PaymentService(prisma);
  const fixtureMerchantIds: string[] = [];

  try {
    await prisma.$connect();

    async function createMerchant() {
      const slug = `integration-${randomUUID()}`;

      const merchant = await prisma.merchant.create({
        data: {
          name: "Integration Test Merchant",
          slug,
        },
      });

      fixtureMerchantIds.push(merchant.id);

      return merchant;
    }

    const merchantA = await createMerchant();
    const merchantB = await createMerchant();

    const key = `payment-${randomUUID()}`;

    const payload = {
      orderReference: `order-${randomUUID()}`,
      amount: "150000",
      currency: "IDR",
      description: "PostgreSQL integration test",
      metadata: {
        source: "integration-test",
      },
    };

    await t.test("10 concurrent requests create one payment", async () => {
      const results = await Promise.all(
        Array.from({ length: 10 }, () =>
          service.create(merchantA.id, key, payload),
        ),
      );

      const created = results.filter((result) => !result.replayed);
      const replayed = results.filter((result) => result.replayed);

      assert.equal(created.length, 1);
      assert.equal(replayed.length, 9);

      const paymentIds = new Set(
        results.map((result) => result.payment.id),
      );

      assert.equal(paymentIds.size, 1);

      const count = await prisma.payment.count({
        where: {
          merchantId: merchantA.id,
          idempotencyKey: key,
        },
      });

      assert.equal(count, 1);

      assert.equal(created[0].payment.status, PaymentStatus.PENDING);
      assert.equal(created[0].payment.amount, BigInt(payload.amount));
    });

    await t.test("same key with different payload returns conflict", async () => {
      await assert.rejects(
        () =>
          service.create(merchantA.id, key, {
            ...payload,
            amount: "200000",
          }),
        (error: unknown) =>
          error instanceof ConflictException &&
          error.getStatus() === 409,
      );

      const count = await prisma.payment.count({
        where: {
          merchantId: merchantA.id,
          idempotencyKey: key,
        },
      });

      assert.equal(count, 1);
    });

    await t.test("same key is independent across merchants", async () => {
      const result = await service.create(
        merchantB.id,
        key,
        payload,
      );

      assert.equal(result.replayed, false);
      assert.equal(result.payment.merchantId, merchantB.id);

      const count = await prisma.payment.count({
        where: {
          merchantId: { in: [merchantA.id, merchantB.id] },
          idempotencyKey: key,
        },
      });

      assert.equal(count, 2);
    });
  } finally {
    try {
      if (fixtureMerchantIds.length > 0) {
        await prisma.payment.deleteMany({
          where: {
            merchantId: { in: fixtureMerchantIds },
          },
        });

        await prisma.merchant.deleteMany({
          where: {
            id: { in: fixtureMerchantIds },
          },
        });
      }
    } finally {
      await prisma.$disconnect();
    }
  }
});
