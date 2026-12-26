import { Injectable, ServiceUnavailableException } from "@nestjs/common";
import { PaymentProvider, ProviderEnvironment } from "@upp/database";
import { PrismaService } from "../prisma/prisma.service";
import { ProviderCredentialsCryptoService } from "./provider-credentials-crypto.service";

export interface ProviderConfigSummary {
  id: string;
  merchantId: string;
  provider: PaymentProvider;
  environment: ProviderEnvironment;
  enabled: boolean;
}

@Injectable()
export class ProviderConfigService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: ProviderCredentialsCryptoService,
  ) {}

  async findMidtransSandboxConfig(
    merchantId: string,
  ): Promise<ProviderConfigSummary> {
    const config = await this.prisma.providerConfig.findUnique({
      where: {
        merchantId_provider_environment: {
          merchantId,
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
    });

    if (!config || !config.enabled) {
      throw new ServiceUnavailableException(
        "Midtrans sandbox is not configured",
      );
    }

    return config;
  }

  async getMidtransSandboxConfigStatus(merchantId: string) {
    const config = await this.prisma.providerConfig.findUnique({
      where: {
        merchantId_provider_environment: {
          merchantId,
          provider: PaymentProvider.MIDTRANS,
          environment: ProviderEnvironment.SANDBOX,
        },
      },
      select: {
        enabled: true,
      },
    });

    return {
      provider: PaymentProvider.MIDTRANS,
      environment: ProviderEnvironment.SANDBOX,
      configured: Boolean(config),
      enabled: config?.enabled ?? false,
    };
  }

  async configureMidtransSandbox(
    merchantId: string,
    serverKey: string,
  ): Promise<ProviderConfigSummary> {
    const credentialsCiphertext = this.crypto.encrypt(serverKey);

    return this.prisma.providerConfig.upsert({
      where: {
        merchantId_provider_environment: {
          merchantId,
          provider: PaymentProvider.MIDTRANS,
          environment: ProviderEnvironment.SANDBOX,
        },
      },
      create: {
        merchantId,
        provider: PaymentProvider.MIDTRANS,
        environment: ProviderEnvironment.SANDBOX,
        credentialsCiphertext,
        encryptionKeyVersion: 1,
        enabled: true,
      },
      update: {
        credentialsCiphertext,
        encryptionKeyVersion: 1,
        enabled: true,
      },
      select: {
        id: true,
        merchantId: true,
        provider: true,
        environment: true,
        enabled: true,
      },
    });
  }

  async getMidtransSandboxServerKey(merchantId: string): Promise<string> {
    const config = await this.prisma.providerConfig.findUnique({
      where: {
        merchantId_provider_environment: {
          merchantId,
          provider: PaymentProvider.MIDTRANS,
          environment: ProviderEnvironment.SANDBOX,
        },
      },
      select: {
        credentialsCiphertext: true,
        encryptionKeyVersion: true,
        enabled: true,
      },
    });

    if (!config || !config.enabled) {
      throw new ServiceUnavailableException(
        "Midtrans sandbox is not configured",
      );
    }

    return this.crypto.decrypt(
      config.credentialsCiphertext,
      config.encryptionKeyVersion,
    );
  }
}
