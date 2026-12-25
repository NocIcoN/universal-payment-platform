import {
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";
import {
  PaymentProvider,
  ProviderEnvironment,
  type PaymentStatus,
} from "@upp/database";
import { PrismaService } from "../prisma/prisma.service";
import { PaymentOutcomeService } from "./payment-outcome.service";
import {
  MidtransStatusClient,
  MidtransStatusError,
} from "./providers/midtrans/midtrans-status.client";
import { mapMidtransStatus } from "./providers/midtrans/midtrans-status.mapper";

export interface MidtransReconciliationResult {
  paymentId: string;
  attemptId: string;
  found: boolean;
  applied: boolean;
  status: PaymentStatus;
}

@Injectable()
export class MidtransReconciliationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly client: MidtransStatusClient,
    private readonly outcomes: PaymentOutcomeService,
  ) {}

  async reconcile(
    merchantId: string,
    paymentId: string,
    serverKey: string,
  ): Promise<MidtransReconciliationResult> {
    if (!serverKey.trim()) {
      throw new ServiceUnavailableException(
        "Midtrans sandbox is not configured",
      );
    }

    const attempt = await this.prisma.paymentAttempt.findFirst({
      where: {
        paymentId,
        provider: PaymentProvider.MIDTRANS,
        environment: ProviderEnvironment.SANDBOX,
        payment: { merchantId },
      },
      orderBy: { attemptNumber: "desc" },
      include: { payment: true },
    });

    if (!attempt) {
      throw new NotFoundException("Payment attempt not found");
    }

    if (!attempt.providerOrderId || attempt.payment.currency !== "IDR") {
      throw new ConflictException("Invalid Midtrans payment attempt");
    }

    let providerStatus: Awaited<
      ReturnType<MidtransStatusClient["getTransactionStatus"]>
    >;

    try {
      providerStatus = await this.client.getTransactionStatus(
        attempt.providerOrderId,
        serverKey,
      );
    } catch (error) {
      if (error instanceof MidtransStatusError && error.code === "NOT_FOUND") {
        return {
          paymentId,
          attemptId: attempt.id,
          found: false,
          applied: false,
          status: attempt.payment.status,
        };
      }

      throw new ServiceUnavailableException(
        "Midtrans transaction status could not be confirmed",
      );
    }

    // Midtrans may return IDR amounts with a decimal suffix, e.g. "15000.00".
    // Compare as integers without floating-point conversion.
    const amount = providerStatus.grossAmount;
    if (
      !amount ||
      !/^\d+(?:\.0+)?$/.test(amount) ||
      BigInt(amount.split(".")[0]) !== attempt.payment.amount
    ) {
      throw new ConflictException("Midtrans payment amount mismatch");
    }

    const next = mapMidtransStatus(
      providerStatus.transactionStatus,
      providerStatus.fraudStatus,
    );

    const result = await this.outcomes.apply(merchantId, attempt.id, next);

    return {
      paymentId,
      attemptId: attempt.id,
      found: true,
      applied: result.applied,
      status: result.status,
    };
  }
}
