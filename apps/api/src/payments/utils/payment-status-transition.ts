import { PaymentStatus } from "@upp/database";

/**
 * Pilot lifecycle policy for an authoritative provider status.
 * UNKNOWN is not a transition target: retain the last known state.
 * Refunds and chargebacks require separate accounting and are not modeled here.
 */
export function canTransitionPaymentStatus(
  current: PaymentStatus,
  next: PaymentStatus,
): boolean {
  if (next === PaymentStatus.UNKNOWN) return false;
  if (current === next) return true;
  if (current === PaymentStatus.PENDING || current === PaymentStatus.UNKNOWN) {
    return (
      next === PaymentStatus.SUCCEEDED ||
      next === PaymentStatus.FAILED ||
      next === PaymentStatus.EXPIRED ||
      next === PaymentStatus.CANCELLED
    );
  }
  // A completed payment must not regress on delayed notifications.
  return false;
}
