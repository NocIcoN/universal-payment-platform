import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PaymentStatus as S } from "@upp/database";
import { canTransitionPaymentStatus } from "../src/payments/utils/payment-status-transition";

describe("payment status transitions", () => {
  it("allows pending payments to reach a terminal state", () => {
    for (const next of [S.SUCCEEDED, S.FAILED, S.EXPIRED, S.CANCELLED]) {
      assert.equal(canTransitionPaymentStatus(S.PENDING, next), true);
    }
  });

  it("allows duplicate known statuses without changing state", () => {
    for (const status of [S.PENDING, S.SUCCEEDED, S.FAILED, S.EXPIRED, S.CANCELLED]) {
      assert.equal(canTransitionPaymentStatus(status, status), true);
    }
  });

  it("does not regress or overwrite terminal statuses", () => {
    for (const current of [S.SUCCEEDED, S.FAILED, S.EXPIRED, S.CANCELLED]) {
      for (const next of Object.values(S)) {
        assert.equal(canTransitionPaymentStatus(current, next), current === next);
      }
    }
  });

  it("does not apply unknown provider statuses", () => {
    for (const current of Object.values(S)) {
      assert.equal(canTransitionPaymentStatus(current, S.UNKNOWN), false);
    }
    assert.equal(canTransitionPaymentStatus(S.UNKNOWN, S.PENDING), false);
    assert.equal(canTransitionPaymentStatus(S.UNKNOWN, S.SUCCEEDED), true);
  });
});
