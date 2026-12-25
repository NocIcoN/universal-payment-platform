import { ValidationPipe } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { getDashboardOrigins } from "./config/dashboard-origins.config";

/**
 * HTTP-level configuration shared by the real server and the integration
 * tests, so tests exercise the same prefix, validation, and CORS rules that
 * run in production.
 */
export function configureApp(app: NestExpressApplication): void {
  const config = app.get(ConfigService);

  app.setGlobalPrefix("api/v1");
  app.disable("x-powered-by");
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // Credentialed CORS only for the exact dashboard origins. The custom header
  // is part of the CSRF contract and forces a preflight from other origins.
  app.enableCors({
    origin: getDashboardOrigins(config),
    credentials: true,
    methods: ["GET", "POST", "PATCH", "OPTIONS"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "X-Requested-With",
      "Idempotency-Key",
    ],
    maxAge: 600,
  });
}
