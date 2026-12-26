import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { ServiceUnavailableException } from "@nestjs/common";
import { PaymentProvider, ProviderEnvironment } from "@upp/database";
import type { PrismaService } from "../src/prisma/prisma.service";
import { ProviderConfigService } from "../src/payments/provider-config.service";

function setup(enabled: boolean | null) {
  const calls: unknown[] = [];

  const prisma = {
    providerConfig: {
      async findUnique(args: unknown) {
        calls.push(args);

        if (enabled === null) {
          return null;
        }

        return {
          id: "config-1",
          merchantId: "merchant-1",
          provider: PaymentProvider.MIDTRANS,
          environment: ProviderEnvironment.SANDBOX,
          enabled,
        };
      },
    },
  } as unknown as PrismaService;

  const crypto = {
    encrypt: (value: string) => `encrypted:${value}`,
    decrypt: (value: string) => value.replace("encrypted:", ""),
  };

  return {
    service: new ProviderConfigService(prisma, crypto as never),
    calls,
  };
}

describe("ProviderConfigService", () => {
  it("returns the enabled Midtrans sandbox configuration", async () => {
    const { service, calls } = setup(true);

    const result = await service.findMidtransSandboxConfig("merchant-1");

    assert.deepEqual(result, {
      id: "config-1",
      merchantId: "merchant-1",
      provider: PaymentProvider.MIDTRANS,
      environment: ProviderEnvironment.SANDBOX,
      enabled: true,
    });

    assert.deepEqual(calls, [
      {
        where: {
          merchantId_provider_environment: {
            merchantId: "merchant-1",
            provider: PaymentProvider.MIDTRANS,
            environment: ProviderEnvironment.SANDBOX,
          },
        },
        select: {
          id: true,
          merchantId: true,
          provider: true,
          environment: true,
          enabled: true,
        },
      },
    ]);
  });

  it("rejects a missing configuration", async () => {
    const { service } = setup(null);

    await assert.rejects(
      service.findMidtransSandboxConfig("merchant-1"),
      ServiceUnavailableException,
    );
  });

  it("rejects a disabled configuration", async () => {
    const { service } = setup(false);

    await assert.rejects(
      service.findMidtransSandboxConfig("merchant-1"),
      ServiceUnavailableException,
    );
  });
});
