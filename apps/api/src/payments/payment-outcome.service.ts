import {
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { PaymentAttemptStatus, PaymentStatus } from "@upp/database";
import { PrismaService } from "../prisma/prisma.service";
import { mapPaymentToAttemptStatus } from "./utils/payment-attempt-status.mapper";
import { canTransitionPaymentStatus } from "./utils/payment-status-transition";

export interface PaymentOutcomeResult {
  applied: boolean;
  status: PaymentStatus;
}
/**
 * Internal persistence only. The caller must supply an authoritative outcome;
 * this service does not receive or validate provider notifications.
 */
@Injectable()
export class PaymentOutcomeService {
  constructor(private readonly prisma: PrismaService) {}

  async apply(
    merchantId: string,
    attemptId: string,
    next: PaymentStatus,
  ): Promise<PaymentOutcomeResult> {
    return this.prisma.$transaction(async (tx) => {
      const attempt = await tx.paymentAttempt.findFirst({
        where: { id: attemptId, payment: { merchantId } },
        include: { payment: true },
      });
      if (!attempt) throw new NotFoundException("Payment attempt not found");

      const current = attempt.payment.status;

      if (current === next) {
        if (
          current === PaymentStatus.PENDING &&
          attempt.status === PaymentAttemptStatus.UNKNOWN
        ) {
          const updated = await tx.paymentAttempt.updateMany({
            where: {
              id: attempt.id,
              status: PaymentAttemptStatus.UNKNOWN,
              payment: {
                merchantId,
                status: PaymentStatus.PENDING,
              },
            },
            data: { status: PaymentAttemptStatus.PENDING },
          });

          return { applied: updated.count === 1, status: current };
        }

        return { applied: false, status: current };
      }

      if (!canTransitionPaymentStatus(current, next)) {
        return { applied: false, status: current };
      }

      {
        // Compare-and-set also locks the row for duplicate outcomes.
        const updated = await tx.payment.updateMany({
          where: { id: attempt.paymentId, merchantId, status: current },
          data: {
            status: next,
            ...(current !== next && next === PaymentStatus.SUCCEEDED
              ? { paidAt: new Date() }
              : {}),
          },
        });
        if (updated.count !== 1) {
          throw new ConflictException("Payment status changed concurrently");
        }
      }

      await tx.paymentAttempt.update({
        where: { id: attempt.id },
        data: { status: mapPaymentToAttemptStatus(next) },
      });
      return { applied: true, status: next };
    });
  }
}
