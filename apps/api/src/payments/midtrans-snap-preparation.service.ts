import { ConflictException, Injectable } from "@nestjs/common";
import { PaymentAttemptStatus } from "@upp/database";
import { PaymentAttemptService } from "./payment-attempt.service";
import { PaymentService } from "./payment.service";
import { buildMidtransSnapPayload } from "./providers/midtrans/midtrans-snap-payload";

/** Prepare local data only; this does not call Midtrans or create a Snap token. */
@Injectable()
export class MidtransSnapPreparationService {
  constructor(
    private readonly payments: PaymentService,
    private readonly attempts: PaymentAttemptService,
  ) {}

  async prepare(
    merchantId: string,
    paymentId: string,
  ): Promise<{
    attemptId: string;
    status: PaymentAttemptStatus;
    snapToken: string | null;
    snapRedirectUrl: string | null;
    payload: ReturnType<typeof buildMidtransSnapPayload>;
  }> {
    const payment = await this.payments.findOne(merchantId, paymentId);
    const attempt = await this.attempts.prepareMidtransSandbox(
      merchantId,
      paymentId,
    );
    if (!attempt.providerOrderId) {
      throw new ConflictException("Payment attempt has no provider order ID");
    }
    const payload = buildMidtransSnapPayload({
      providerOrderId: attempt.providerOrderId,
      amount: payment.amount.toString(),
      currency: payment.currency,
    });
    return {
      attemptId: attempt.id,
      status: attempt.status,
      snapToken: attempt.snapToken,
      snapRedirectUrl: attempt.snapRedirectUrl,
      payload,
    };
  }
}
