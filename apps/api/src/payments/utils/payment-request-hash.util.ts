
import { createHash } from "node:crypto";

type PaymentHashInput = {
  orderReference: string;
  amount: string;
  currency: string;
  description?: string;
  metadata?: Record<string, unknown>;
};

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(canonicalize);
  }

  if (value !== null && typeof value === "object") {
    const record = value as Record<string, unknown>;

    return Object.fromEntries(
      Object.keys(record)
        .sort()
        .map((key) => [key, canonicalize(record[key])]),
    );
  }

  return value;
}

export function createPaymentRequestHash(
  input: PaymentHashInput,
): string {
  const canonicalPayload = {
    orderReference: input.orderReference,
    amount: input.amount,
    currency: input.currency,
    description: input.description ?? null,
    metadata: input.metadata ?? null,
  };

  return createHash("sha256")
    .update(JSON.stringify(canonicalize(canonicalPayload)))
    .digest("hex");
}
