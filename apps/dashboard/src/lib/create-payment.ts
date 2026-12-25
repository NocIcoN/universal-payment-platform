import type { CreatePaymentInput } from "./api/types";

export interface PaymentFormValues {
  orderReference: string;
  amount: string;
  currency: string;
  description: string;
}

export type PaymentFormErrors = Partial<
  Record<keyof PaymentFormValues, string>
>;

export function validatePaymentForm(
  values: PaymentFormValues,
): PaymentFormErrors {
  const errors: PaymentFormErrors = {};
  const reference = values.orderReference.trim();

  if (!reference || reference.length > 100) {
    errors.orderReference = "Enter an order reference of 1–100 characters.";
  }

  if (!/^[1-9]\d{0,17}$/.test(values.amount.trim())) {
    errors.amount =
      "Enter a positive integer of up to 18 digits, without leading zeros.";
  }

  if (!/^[A-Z]{3}$/.test(values.currency.trim())) {
    errors.currency = "Enter a three-letter uppercase currency code.";
  }

  if (values.description.trim().length > 500) {
    errors.description = "Description must not exceed 500 characters.";
  }

  return errors;
}

export function paymentFormPayload(
  values: PaymentFormValues,
): CreatePaymentInput {
  const description = values.description.trim();

  return {
    orderReference: values.orderReference.trim(),
    amount: values.amount.trim(),
    currency: values.currency.trim(),
    ...(description ? { description } : {}),
  };
}
