import {
  Controller,
  ForbiddenException,
  Get,
  Req,
  UseGuards,
} from "@nestjs/common";
import { UserRole } from "@upp/database";
import type { Request } from "express";
import { Roles } from "../auth/decorators/roles.decorator";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { RolesGuard } from "../auth/guards/roles.guard";
import type { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { DashboardService } from "./dashboard.service";
import type {
  AdminDashboardSummary,
  MerchantDashboardSummary,
} from "./dashboard.service";

@Controller("dashboard")
@UseGuards(JwtAuthGuard, RolesGuard)
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get("admin/summary")
  @Roles(UserRole.SUPER_ADMIN)
  adminSummary(): Promise<AdminDashboardSummary> {
    return this.dashboard.adminSummary();
  }

  @Get("merchant/summary")
  @Roles(UserRole.MERCHANT)
  merchantSummary(
    @Req() request: Request & { user: AuthenticatedUser },
  ): Promise<MerchantDashboardSummary> {
    if (!request.user.merchantId) {
      throw new ForbiddenException("Merchant account required");
    }

    return this.dashboard.merchantSummary(request.user.merchantId);
  }
}
