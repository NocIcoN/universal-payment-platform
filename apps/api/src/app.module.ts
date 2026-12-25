import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { AuthModule } from "./auth/auth.module";
import { RedisModule } from "./redis/redis.module";
import { HealthModule } from "./health/health.module";
import { MerchantModule } from "./merchants/merchant.module";
import { PrismaModule } from "./prisma/prisma.module";
import { DashboardModule } from "./dashboard/dashboard.module";
import { PaymentModule } from "./payments/payment.module";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: "../../.env",
    }),
    DashboardModule,
    PaymentModule,
    PrismaModule,
    RedisModule,
    HealthModule,
    MerchantModule,
    AuthModule,
  ],
})
export class AppModule {}
