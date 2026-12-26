import {
  ConflictException,
  Injectable,
  ServiceUnavailableException,
} from "@nestjs/common";
import { PaymentAttemptStatus } from "@upp/database";
import { MidtransSnapPreparationService } from "./midtrans-snap-preparation.service";
import { PaymentAttemptService } from "./payment-attempt.service";
import {
  MidtransSnapClient,
  MidtransSnapError,
} from "./providers/midtrans/midtrans-snap.client";

@Injectable()
export class MidtransSandboxService {
  constructor(
    private readonly preparation: MidtransSnapPreparationService,
    private readonly attempts: PaymentAttemptService,
    private readonly client: MidtransSnapClient,
  ) {}

  async createTransaction(
    merchantId: string,
    paymentId: string,
    serverKey: string,
  ) {
    if (!serverKey.trim()) {
      throw new ServiceUnavailableException(
        "Midtrans sandbox is not configured",
      );
    }

    const prepared = await this.preparation.prepare(merchantId, paymentId);
    const { attemptId, payload } = prepared;

    if (prepared.status === PaymentAttemptStatus.PENDING) {
      if (!prepared.snapToken || !prepared.snapRedirectUrl) {
        throw new ConflictException(
          "Existing pending attempt has no persisted Snap result",
        );
      }

      return {
        paymentId,
        attemptId,
        token: prepared.snapToken,
        redirectUrl: prepared.snapRedirectUrl,
      };
    }

    if (prepared.status !== PaymentAttemptStatus.CREATED) {
      throw new ConflictException(
        "Payment attempt must be reconciled before another request",
      );
    }

    await this.attempts.claimMidtransSandbox(merchantId, attemptId);

    let result: Awaited<ReturnType<MidtransSnapClient["createTransaction"]>>;

    try {
      result = await this.client.createTransaction(payload, serverKey);
    } catch (error) {
      const failureCode =
        error instanceof MidtransSnapError ? error.code : "REQUEST_FAILED";

      await this.attempts.finishMidtransSandboxRequest(
        merchantId,
        attemptId,
        "UNKNOWN",
        failureCode,
      );

      throw new ServiceUnavailableException(
        "Midtrans transaction could not be confirmed",
      );
    }

    await this.attempts.completeMidtransSandboxRequest(
      merchantId,
      attemptId,
      result.token,
      result.redirectUrl,
    );

    return {
      paymentId,
      attemptId,
      token: result.token,
      redirectUrl: result.redirectUrl,
    };
  }
}
