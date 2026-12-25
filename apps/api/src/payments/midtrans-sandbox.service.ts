import { Injectable, ServiceUnavailableException } from "@nestjs/common";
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

    const { attemptId, payload } = await this.preparation.prepare(
      merchantId,
      paymentId,
    );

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

    await this.attempts.finishMidtransSandboxRequest(
      merchantId,
      attemptId,
      "PENDING",
    );

    return {
      paymentId,
      attemptId,
      token: result.token,
      redirectUrl: result.redirectUrl,
    };
  }
}
