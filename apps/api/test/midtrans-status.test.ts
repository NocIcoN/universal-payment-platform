import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PaymentStatus } from "@upp/database";
import { mapMidtransStatus } from "../src/payments/providers/midtrans/midtrans-status.mapper";

describe("Midtrans status mapping", () => {
  it("maps ordinary payment lifecycle statuses", () => {
    const cases = [
      ["pending", PaymentStatus.PENDING],
      ["authorize", PaymentStatus.PENDING],
      ["deny", PaymentStatus.FAILED],
      ["failure", PaymentStatus.FAILED],
      ["cancel", PaymentStatus.CANCELLED],
      ["expire", PaymentStatus.EXPIRED],
      ["settlement", PaymentStatus.SUCCEEDED],
      ["capture", PaymentStatus.SUCCEEDED],
    ] as const;
    for (const [status, expected] of cases) {
      assert.equal(mapMidtransStatus(status), expected, status);
    }
  });

  it("requires accepted fraud status when supplied for success", () => {
    for (const status of ["capture", "settlement"]) {
      assert.equal(mapMidtransStatus(status, "accept"), PaymentStatus.SUCCEEDED);
      assert.equal(mapMidtransStatus(status, "challenge"), PaymentStatus.UNKNOWN);
      assert.equal(mapMidtransStatus(status, "deny"), PaymentStatus.UNKNOWN);
      assert.equal(mapMidtransStatus(status, "unexpected"), PaymentStatus.UNKNOWN);
    }
  });

  it("does not treat unsupported statuses as successful", () => {
    for (const status of ["refund", "partial_refund", "chargeback", "partial_chargeback", "new_status", ""]) {
      assert.equal(mapMidtransStatus(status), PaymentStatus.UNKNOWN);
    }
  });
});
