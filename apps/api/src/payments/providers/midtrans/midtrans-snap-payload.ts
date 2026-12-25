/**
 * Build the transaction_details portion of a Midtrans Snap request.
 * The pilot supports IDR only. Midtrans expects gross_amount as a JSON number;
 * reject values that cannot be represented exactly rather than rounding them.
 */
export type MidtransSnapInput = {
  providerOrderId: string;
  amount: string;
  currency: string;
};

export type MidtransSnapPayload = {
  transaction_details: {
    order_id: string;
    gross_amount: number;
  };
};

export function buildMidtransSnapPayload(
  input: MidtransSnapInput,
): MidtransSnapPayload {
  if (!input.providerOrderId || input.providerOrderId.length > 50) {
    throw new RangeError("Midtrans order ID must be 1-50 characters");
  }
  if (input.currency !== "IDR") {
    throw new RangeError("The Midtrans pilot supports IDR only");
  }
  if (!/^[1-9]\d*$/.test(input.amount)) {
    throw new RangeError("Amount must be a positive integer string");
  }
  const grossAmount = Number(input.amount);
  if (!Number.isSafeInteger(grossAmount)) {
    throw new RangeError("Amount exceeds the safe integer range");
  }
  return {
    transaction_details: {
      order_id: input.providerOrderId,
      gross_amount: grossAmount,
    },
  };
}
