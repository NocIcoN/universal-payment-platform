
import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { PaymentController } from "./payment.controller";
import { PaymentAttemptService } from "./payment-attempt.service";
import { PaymentService } from "./payment.service";

@Module({
  imports: [AuthModule],
  controllers: [PaymentController],
  providers: [PaymentService, PaymentAttemptService],
})
export class PaymentModule {}
