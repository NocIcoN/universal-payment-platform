import { Injectable } from "@nestjs/common";
import { MerchantStatus, PaymentStatus } from "@upp/database";
import { PrismaService } from "../prisma/prisma.service";

export interface AdminDashboardSummary {
  merchants: {
    total: number;
    pending: number;
    active: number;
    suspended: number;
  };
}

export interface MerchantDashboardSummary {
  payments: {
    total: number;
    byStatus: Record<PaymentStatus, number>;
  };
}

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async adminSummary(): Promise<AdminDashboardSummary> {
    const [total, pending, active, suspended] = await Promise.all([
      this.prisma.merchant.count(),
      this.prisma.merchant.count({ where: { status: MerchantStatus.PENDING } }),
      this.prisma.merchant.count({ where: { status: MerchantStatus.ACTIVE } }),
      this.prisma.merchant.count({
        where: { status: MerchantStatus.SUSPENDED },
      }),
    ]);

    return { merchants: { total, pending, active, suspended } };
  }

  async merchantSummary(
    merchantId: string,
  ): Promise<MerchantDashboardSummary> {
    const statuses = Object.values(PaymentStatus);

    const [total, counts] = await Promise.all([
      this.prisma.payment.count({ where: { merchantId } }),
      Promise.all(
        statuses.map((status) =>
          this.prisma.payment.count({ where: { merchantId, status } }),
        ),
      ),
    ]);

    const byStatus = Object.fromEntries(
      statuses.map((status, index) => [status, counts[index]]),
    ) as Record<PaymentStatus, number>;

    return { payments: { total, byStatus } };
  }
}
