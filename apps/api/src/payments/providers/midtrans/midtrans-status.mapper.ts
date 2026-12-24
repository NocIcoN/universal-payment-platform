import { PaymentStatus } from "@upp/database";

/**
 * Maps a provider status to UPP's current payment model.
 * This is a pure mapping only; it does not authenticate notifications or
 * authorize database updates. Refunds and chargebacks need a richer model.
 */
export function mapMidtransStatus(
  transactionStatus: string,
  fraudStatus?: string | null,
): PaymentStatus {
  if (transactionStatus === "capture" || transactionStatus === "settlement") {
    return fraudStatus == null || fraudStatus === "accept"
      ? PaymentStatus.SUCCEEDED
      : PaymentStatus.UNKNOWN;
  }

  switch (transactionStatus) {
    case "pending":
    case "authorize":
      return PaymentStatus.PENDING;
    case "deny":
    case "failure":
      return PaymentStatus.FAILED;
    case "cancel":
      return PaymentStatus.CANCELLED;
    case "expire":
      return PaymentStatus.EXPIRED;
    default:
      return PaymentStatus.UNKNOWN;
  }
}
