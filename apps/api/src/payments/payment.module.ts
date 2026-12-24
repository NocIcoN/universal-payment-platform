
import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { PaymentController } from "./payment.controller";
import { PaymentOutcomeService } from "./payment-outcome.service";
import { PaymentAttemptService } from "./payment-attempt.service";
import { PaymentService } from "./payment.service";

@Module({
  imports: [AuthModule],
  controllers: [PaymentController],
  providers: [PaymentService, PaymentAttemptService, PaymentOutcomeService],
})
export class PaymentModule {}
