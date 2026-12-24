import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { PaymentController } from "./payment.controller";
import { MidtransSnapPreparationService } from "./midtrans-snap-preparation.service";
import { MidtransSandboxService } from "./midtrans-sandbox.service";
import { PaymentOutcomeService } from "./payment-outcome.service";
import { PaymentAttemptService } from "./payment-attempt.service";
import { PaymentService } from "./payment.service";
import { MidtransSnapClient } from "./providers/midtrans/midtrans-snap.client";
import { ProviderConfigService } from "./provider-config.service";

@Module({
  imports: [AuthModule],
  controllers: [PaymentController],
  providers: [
    PaymentService,
    PaymentAttemptService,
    PaymentOutcomeService,
    MidtransSnapPreparationService,
    MidtransSandboxService,
    ProviderConfigService,
    {
      provide: MidtransSnapClient,
      useFactory: () => new MidtransSnapClient(),
    },
  ],
})
export class PaymentModule {}
