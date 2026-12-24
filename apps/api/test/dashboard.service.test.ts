import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { MerchantStatus, PaymentStatus } from "@upp/database";
import type { PrismaService } from "../src/prisma/prisma.service";
import { DashboardService } from "../src/dashboard/dashboard.service";

describe("DashboardService", () => {
  it("reports merchant counts by status", async () => {
    const prisma = {
      merchant: {
        count: async (args?: { where: { status: MerchantStatus } }) =>
          args ? { PENDING: 1, ACTIVE: 2, SUSPENDED: 3 }[args.where.status] : 6,
      },
    } as unknown as PrismaService;
    assert.deepEqual(await new DashboardService(prisma).adminSummary(), {
      merchants: { total: 6, pending: 1, active: 2, suspended: 3 },
    });
  });

  it("scopes every payment count to the requested merchant", async () => {
    const calls: { merchantId: string; status?: PaymentStatus }[] = [];
    const prisma = {
      payment: {
        count: async ({ where }: { where: { merchantId: string; status?: PaymentStatus } }) => {
          calls.push(where);
          return !where.status ? 2 : where.status === PaymentStatus.PENDING ? 2 : 0;
        },
      },
    } as unknown as PrismaService;
    const result = await new DashboardService(prisma).merchantSummary("merchant-a");
    assert.equal(result.payments.total, 2);
    assert.equal(result.payments.byStatus.PENDING, 2);
    assert.equal(result.payments.byStatus.SUCCEEDED, 0);
    assert.ok(calls.every((call) => call.merchantId === "merchant-a"));
    assert.equal(calls.length, Object.values(PaymentStatus).length + 1);
  });
});
