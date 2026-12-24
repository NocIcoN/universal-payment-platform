import { Injectable, ServiceUnavailableException } from "@nestjs/common";
import { PaymentProvider, ProviderEnvironment } from "@upp/database";
import { PrismaService } from "../prisma/prisma.service";

export interface ProviderConfigSummary {
  id: string;
  merchantId: string;
  provider: PaymentProvider;
  environment: ProviderEnvironment;
  enabled: boolean;
}

@Injectable()
export class ProviderConfigService {
  constructor(private readonly prisma: PrismaService) {}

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
}
