import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PaymentAttemptStatus as A, PaymentStatus as P } from "@upp/database";
import { mapPaymentToAttemptStatus } from "../src/payments/utils/payment-attempt-status.mapper";

describe("payment attempt status mapping", () => {
  it("maps pending and successful outcomes", () => {
    assert.equal(mapPaymentToAttemptStatus(P.PENDING), A.PENDING);
    assert.equal(mapPaymentToAttemptStatus(P.SUCCEEDED), A.SUCCEEDED);
  });

  it("maps unsuccessful terminal outcomes to failed attempts", () => {
    for (const status of [P.FAILED, P.EXPIRED, P.CANCELLED]) {
      assert.equal(mapPaymentToAttemptStatus(status), A.FAILED);
    }
  });

  it("keeps unknown outcomes distinct from failures", () => {
    assert.equal(mapPaymentToAttemptStatus(P.UNKNOWN), A.UNKNOWN);
  });
});
