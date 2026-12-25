import { PAYMENT_STATUSES, type PaymentStatus } from "@/lib/api/types";
import type { StatusPresentation } from "@/lib/merchant-status";

const PRESENTATION: Record<PaymentStatus, StatusPresentation> = {
  PENDING: { label: "Pending", tone: "warning" },
  SUCCEEDED: { label: "Succeeded", tone: "success" },
  FAILED: { label: "Failed", tone: "danger" },
  EXPIRED: { label: "Expired", tone: "neutral" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
  UNKNOWN: { label: "Not yet known", tone: "warning" },
};

export function isPaymentStatus(value: string): value is PaymentStatus {
  return (PAYMENT_STATUSES as readonly string[]).includes(value);
}

export function presentPaymentStatus(status: string): StatusPresentation {
  return isPaymentStatus(status) ? PRESENTATION[status] : { label: "Unrecognised", tone: "neutral" };
}

/**
 * IDR amounts are whole rupiah (the Midtrans convention and the API example).
 * Other currencies have no agreed exponent yet, so show the raw integer.
 */
export function formatAmount(amount: string, currency: string): string {
  if (!/^\d+$/.test(amount)) return "—";
  if (currency !== "IDR") return `${currency} ${amount} (minor units)`;
  return `Rp ${amount.replace(/\B(?=(\d{3})+(?!\d))/g, ".")}`;
}
