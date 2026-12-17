import { ConfigService } from "@nestjs/config";

export function getJwtAccessSecret(configService: ConfigService): string {
  const secret = configService.get<string>("JWT_ACCESS_SECRET");

  if (!secret || secret.length < 32) {
    throw new Error(
      "JWT_ACCESS_SECRET must be configured with at least 32 characters.",
    );
  }

  if (secret === "replace_with_a_random_secret_at_least_32_characters") {
    throw new Error("JWT_ACCESS_SECRET must not use the example placeholder.");
  }

  return secret;
}
