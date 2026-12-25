import { describe, expect, it } from "vitest";
import {
  paymentFormPayload,
  validatePaymentForm,
  type PaymentFormValues,
} from "../src/lib/create-payment";

const valid: PaymentFormValues = {
  orderReference: "MELVAL-001",
  amount: "150000",
  currency: "IDR",
  description: "",
};

describe("create payment form", () => {
  it("accepts valid values", () => {
    expect(validatePaymentForm(valid)).toEqual({});
  });

  it("rejects missing and invalid fields", () => {
    const errors = validatePaymentForm({
      ...valid,
      orderReference: " ",
      amount: "0",
      currency: "idr",
      description: "x".repeat(501),
    });
    expect(Object.keys(errors).sort()).toEqual(
      ["amount", "currency", "description", "orderReference"].sort(),
    );
  });

  it.each(["-1", "01", "1.5", "1e3", "1234567890123456789"])(
    "rejects invalid amount %s",
    (amount) => {
      expect(validatePaymentForm({ ...valid, amount }).amount).toBeDefined();
    },
  );

  it("preserves precision for the maximum amount", () => {
    const amount = "999999999999999999";
    expect(validatePaymentForm({ ...valid, amount })).toEqual({});
    expect(paymentFormPayload({ ...valid, amount }).amount).toBe(amount);
  });

  it("enforces reference length", () => {
    expect(
      validatePaymentForm({ ...valid, orderReference: "x".repeat(101) })
        .orderReference,
    ).toBeDefined();
  });

  it("trims values and omits empty descriptions", () => {
    expect(
      paymentFormPayload({
        ...valid,
        orderReference: "  MELVAL-001  ",
        description: "  ",
      }),
    ).toEqual({
      orderReference: "MELVAL-001",
      amount: "150000",
      currency: "IDR",
    });
  });

  it("includes a non-empty description", () => {
    expect(
      paymentFormPayload({ ...valid, description: "  Order 1  " }).description,
    ).toBe("Order 1");
  });
});
