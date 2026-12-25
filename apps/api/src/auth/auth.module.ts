import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtModule } from "@nestjs/jwt";
import { PrismaModule } from "../prisma/prisma.module";
import { getJwtAccessSecret } from "../config/jwt.config";
import { AuthController } from "./auth.controller";
import { AuthMeController } from "./auth-me.controller";
import { AuthService } from "./auth.service";
import { RefreshCookieService } from "./cookies/refresh-cookie.service";
import { CsrfOriginGuard } from "./guards/csrf-origin.guard";
import { JwtAuthGuard } from "./guards/jwt-auth.guard";
import { RolesGuard } from "./guards/roles.guard";
import { JwtStrategy } from "./strategies/jwt.strategy";
import { LoginRateLimitService } from "./login-rate-limit.service";

@Module({
  imports: [
    PrismaModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: getJwtAccessSecret(configService),
        signOptions: {
          expiresIn: "15m",
        },
      }),
    }),
  ],
  controllers: [AuthController, AuthMeController],
  providers: [
    AuthService,
    RefreshCookieService,
    CsrfOriginGuard,
    LoginRateLimitService,
    JwtStrategy,
    JwtAuthGuard,
    RolesGuard,
  ],
  exports: [AuthService, JwtAuthGuard, RolesGuard],
})
export class AuthModule {}
