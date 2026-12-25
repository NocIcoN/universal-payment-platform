import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildMidtransSnapPayload } from "../src/payments/providers/midtrans/midtrans-snap-payload";

describe("Midtrans Snap payload", () => {
  const input = { providerOrderId: "upp-pilot-001", amount: "150000", currency: "IDR" };

  it("builds transaction details with an exact numeric amount", () => {
    assert.deepEqual(buildMidtransSnapPayload(input), {
      transaction_details: { order_id: "upp-pilot-001", gross_amount: 150000 },
    });
  });

  it("rejects unsupported currencies and invalid order IDs", () => {
    assert.throws(() => buildMidtransSnapPayload({ ...input, currency: "USD" }), RangeError);
    for (const providerOrderId of ["", "a".repeat(51)]) {
      assert.throws(() => buildMidtransSnapPayload({ ...input, providerOrderId }), RangeError);
    }
  });

  it("rejects invalid or unsafe amounts", () => {
    for (const amount of ["0", "-1", "1.5", "01", "1e3", "9007199254740992"]) {
      assert.throws(() => buildMidtransSnapPayload({ ...input, amount }), RangeError);
    }
    assert.equal(
      buildMidtransSnapPayload({ ...input, amount: "9007199254740991" }).transaction_details.gross_amount,
      Number.MAX_SAFE_INTEGER,
    );
  });
});
