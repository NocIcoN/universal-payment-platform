"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button, LinkButton } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";
import { PageHeader } from "@/components/ui/page-header";
import { useToast } from "@/components/ui/toast";
import { createPayment } from "@/lib/api/payments";
import { ApiError, describeError, mapFieldErrors } from "@/lib/api/errors";
import {
  paymentFormPayload,
  validatePaymentForm,
  type PaymentFormErrors,
  type PaymentFormValues,
} from "@/lib/create-payment";

const INITIAL_VALUES: PaymentFormValues = {
  orderReference: "",
  amount: "",
  currency: "IDR",
  description: "",
};

export function CreatePayment() {
  const router = useRouter();
  const { notify } = useToast();
  const [values, setValues] = useState<PaymentFormValues>(INITIAL_VALUES);
  const [errors, setErrors] = useState<PaymentFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const inFlight = useRef(false);
  const attempt = useRef<{ fingerprint: string; key: string } | null>(null);

  function update(field: keyof PaymentFormValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setFormError(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;

    const nextErrors = validatePaymentForm(values);
    setErrors(nextErrors);
    setFormError(null);
    if (Object.keys(nextErrors).length > 0) return;

    const payload = paymentFormPayload(values);
    const fingerprint = JSON.stringify(payload);

    if (!attempt.current || attempt.current.fingerprint !== fingerprint) {
      attempt.current = { fingerprint, key: crypto.randomUUID() };
    }

    inFlight.current = true;
    setSubmitting(true);

    try {
      const payment = await createPayment(payload, attempt.current.key);
      notify(
        payment.replayed ? "Existing payment retrieved." : "Payment created.",
      );
      router.replace(
        `/merchant/transactions/${encodeURIComponent(payment.id)}`,
      );
    } catch (error) {
      if (error instanceof ApiError && error.kind === "validation") {
        const mapped = mapFieldErrors(error, [
          "orderReference",
          "amount",
          "currency",
          "description",
        ]);
        setErrors(mapped.fieldErrors);
        setFormError(
          mapped.formErrors.join(" ") ||
            (Object.keys(mapped.fieldErrors).length
              ? "Please check the highlighted fields."
              : describeError(error)),
        );
      } else {
        setFormError(describeError(error));
      }
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Create Payment"
        description="Record a new payment for your business."
        actions={
          <LinkButton href="/merchant/transactions">
            All transactions
          </LinkButton>
        }
      />
      <form
        onSubmit={submit}
        noValidate
        style={{ maxWidth: "36rem", display: "grid", gap: "1rem" }}
      >
        {formError ? <Alert tone="danger">{formError}</Alert> : null}
        <Field label="Order reference" required error={errors.orderReference}>
          {(props) => (
            <Input
              {...props}
              value={values.orderReference}
              maxLength={100}
              disabled={submitting}
              onChange={(event) => update("orderReference", event.target.value)}
              placeholder="e.g. MELVAL-001"
            />
          )}
        </Field>
        <Field
          label="Amount"
          required
          error={errors.amount}
          hint="Enter a positive integer. For IDR, use whole rupiah."
        >
          {(props) => (
            <Input
              {...props}
              value={values.amount}
              inputMode="numeric"
              maxLength={18}
              disabled={submitting}
              onChange={(event) => update("amount", event.target.value)}
              placeholder="e.g. 150000"
            />
          )}
        </Field>
        <Field
          label="Currency"
          required
          error={errors.currency}
          hint="Three-letter currency code."
        >
          {(props) => (
            <Input
              {...props}
              value={values.currency}
              maxLength={3}
              disabled={submitting}
              onChange={(event) =>
                update("currency", event.target.value.toUpperCase())
              }
              placeholder="IDR"
            />
          )}
        </Field>
        <Field label="Description" optionalLabel error={errors.description}>
          {(props) => (
            <Input
              {...props}
              value={values.description}
              maxLength={500}
              disabled={submitting}
              onChange={(event) => update("description", event.target.value)}
              placeholder="Payment description"
            />
          )}
        </Field>
        <div>
          <Button type="submit" variant="primary" loading={submitting}>
            Create Payment
          </Button>
        </div>
      </form>
    </>
  );
}
