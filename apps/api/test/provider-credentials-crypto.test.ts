import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { ServiceUnavailableException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { ProviderCredentialsCryptoService } from "../src/payments/provider-credentials-crypto.service";

function setup(key = "ab".repeat(32)) {
  const config = new ConfigService({ APP_ENCRYPTION_KEY: key });
  return new ProviderCredentialsCryptoService(config);
}

describe("ProviderCredentialsCryptoService", () => {
  it("encrypts and decrypts a credential", () => {
    const crypto = setup();
    const secret = "sandbox-test-credential";

    const encrypted = crypto.encrypt(secret);

    assert.notEqual(encrypted, secret);
    assert.equal(crypto.decrypt(encrypted, 1), secret);
  });

  it("uses a different IV for each encryption", () => {
    const crypto = setup();

    assert.notEqual(
      crypto.encrypt("sandbox-test-credential"),
      crypto.encrypt("sandbox-test-credential"),
    );
  });

  it("rejects a credential encrypted with another key", () => {
    const encrypted = setup().encrypt("sandbox-test-credential");

    assert.throws(
      () => setup("cd".repeat(32)).decrypt(encrypted, 1),
      ServiceUnavailableException,
    );
  });

  it("rejects an unsupported key version", () => {
    const crypto = setup();
    const encrypted = crypto.encrypt("sandbox-test-credential");

    assert.throws(
      () => crypto.decrypt(encrypted, 2),
      ServiceUnavailableException,
    );
  });

  it("rejects a malformed encryption key", () => {
    assert.throws(
      () => setup("invalid").encrypt("sandbox-test-credential"),
      ServiceUnavailableException,
    );
  });
});
