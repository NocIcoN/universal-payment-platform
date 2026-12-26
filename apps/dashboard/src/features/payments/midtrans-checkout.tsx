"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import {
  prepareMidtransCheckout,
  reconcileMidtransPayment,
} from "@/lib/api/payments";
import type { MidtransCheckoutResponse } from "@/lib/api/types";

interface MidtransCheckoutProps {
  paymentId: string;
  status: string;
  onRefresh: () => void;
}

export function MidtransCheckout({
  paymentId,
  status,
  onRefresh,
}: MidtransCheckoutProps) {
  const [checkout, setCheckout] =
    useState<MidtransCheckoutResponse | null>(null);

  const [busy, setBusy] =
    useState<"checkout" | "reconcile" | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const canCheckout = status === "PENDING";
  const canReconcile =
    status === "PENDING" || status === "UNKNOWN";

  async function handleCheckout() {
    if (busy) return;

    setBusy("checkout");
    setError(null);
    setMessage(null);

    try {
      const response = await prepareMidtransCheckout(paymentId);
      setCheckout(response);
      setMessage("Checkout is ready. Open the payment page to continue.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not prepare checkout.",
      );
    } finally {
      setBusy(null);
    }
  }

  async function handleReconcile() {
    if (busy) return;

    setBusy("reconcile");
    setError(null);
    setMessage(null);

    try {
      const result = await reconcileMidtransPayment(paymentId);

      if (!result.found) {
        setMessage("Transaction was not found at Midtrans yet.");
      } else {
        setMessage(`Payment status: ${result.status}`);
      }

      onRefresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not check payment status.",
      );
    } finally {
      setBusy(null);
    }
  }

  if (!canCheckout && !canReconcile) return null;

  return (
    <section
      aria-label="Midtrans sandbox checkout"
      style={{ marginBottom: "1.5rem" }}
    >
      <h2>Midtrans Sandbox</h2>

      <p>Prepare checkout or check the provider payment status.</p>

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "0.75rem",
          alignItems: "center",
        }}
      >
        {canCheckout && !checkout ? (
          <Button
            onClick={handleCheckout}
            disabled={busy !== null}
          >
            {busy === "checkout" ? "Preparing..." : "Prepare Checkout"}
          </Button>
        ) : null}

        {canCheckout && checkout ? (
          <a
            href={checkout.redirectUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            Open Payment Page ↗
          </a>
        ) : null}

        {canReconcile ? (
          <Button
            onClick={handleReconcile}
            disabled={busy !== null}
          >
            {busy === "reconcile"
              ? "Checking..."
              : "Check Payment Status"}
          </Button>
        ) : null}
      </div>

      {message ? (
        <p role="status">{message}</p>
      ) : null}

      {error ? (
        <Alert tone="warning" title="Midtrans request failed">
          {error}
        </Alert>
      ) : null}
    </section>
  );
}
