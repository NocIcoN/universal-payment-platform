import { PaymentAttemptStatus, PaymentStatus } from "@upp/database";

/**
 * Project a known payment outcome onto the coarser attempt lifecycle.
 * The current attempt model has no EXPIRED or CANCELLED state.
 * UNKNOWN is deliberately not treated as a failure.
 */
export function mapPaymentToAttemptStatus(
  status: PaymentStatus,
): PaymentAttemptStatus {
  switch (status) {
    case PaymentStatus.PENDING:
      return PaymentAttemptStatus.PENDING;
    case PaymentStatus.SUCCEEDED:
      return PaymentAttemptStatus.SUCCEEDED;
    case PaymentStatus.FAILED:
    case PaymentStatus.EXPIRED:
    case PaymentStatus.CANCELLED:
      return PaymentAttemptStatus.FAILED;
    case PaymentStatus.UNKNOWN:
      return PaymentAttemptStatus.UNKNOWN;
  }
}
