import { Injectable, ServiceUnavailableException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

@Injectable()
export class ProviderCredentialsCryptoService {
  constructor(private readonly config: ConfigService) {}

  private getKey(): Buffer {
    const value = this.config.get<string>("APP_ENCRYPTION_KEY");

    if (!value || !/^[a-fA-F0-9]{64}$/.test(value)) {
      throw new ServiceUnavailableException(
        "Credential encryption is not configured",
      );
    }

    return Buffer.from(value, "hex");
  }

  encrypt(plaintext: string): string {
    if (!plaintext) {
      throw new ServiceUnavailableException("Invalid provider credential");
    }

    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", this.getKey(), iv);

    const ciphertext = Buffer.concat([
      cipher.update(plaintext, "utf8"),
      cipher.final(),
    ]);

    const tag = cipher.getAuthTag();

    return [
      "v1",
      iv.toString("base64"),
      tag.toString("base64"),
      ciphertext.toString("base64"),
    ].join(":");
  }

  decrypt(value: string, keyVersion: number): string {
    try {
      if (keyVersion !== 1) {
        throw new Error("Unsupported key version");
      }

      const parts = value.split(":");

      if (parts.length !== 4 || parts[0] !== "v1") {
        throw new Error("Invalid encrypted credential");
      }

      const [, ivEncoded, tagEncoded, ciphertextEncoded] = parts;
      const iv = Buffer.from(ivEncoded, "base64");
      const tag = Buffer.from(tagEncoded, "base64");
      const ciphertext = Buffer.from(ciphertextEncoded, "base64");

      if (iv.length !== 12 || tag.length !== 16 || !ciphertext.length) {
        throw new Error("Invalid encrypted credential");
      }

      const decipher = createDecipheriv("aes-256-gcm", this.getKey(), iv);

      decipher.setAuthTag(tag);

      return Buffer.concat([
        decipher.update(ciphertext),
        decipher.final(),
      ]).toString("utf8");
    } catch {
      throw new ServiceUnavailableException(
        "Unable to decrypt provider credentials",
      );
    }
  }
}
