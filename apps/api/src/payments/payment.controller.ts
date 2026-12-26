import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Headers,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
  Res,
  Put,
} from "@nestjs/common";
import { UserRole, PaymentProvider, ProviderEnvironment } from "@upp/database";
import type { Request, Response } from "express";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { RolesGuard } from "../auth/guards/roles.guard";
import { Roles } from "../auth/decorators/roles.decorator";
import type { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { CreatePaymentDto } from "./dto/create-payment.dto";
import { ListPaymentsQueryDto } from "./dto/list-payments-query.dto";
import { PaymentService } from "./payment.service";
import { MidtransSandboxService } from "./midtrans-sandbox.service";
import {
  MidtransReconciliationService,
  type MidtransReconciliationResult,
} from "./midtrans-reconciliation.service";
import { ConfigureMidtransSandboxDto } from "./dto/configure-midtrans-sandbox.dto";
import { ProviderConfigService } from "./provider-config.service";

type AuthenticatedRequest = Request & {
  user: AuthenticatedUser;
};

@Controller("payments")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.MERCHANT)
export class PaymentController {
  constructor(
    private readonly payments: PaymentService,
    private readonly providerConfigs: ProviderConfigService,
    private readonly midtransSandbox: MidtransSandboxService,
    private readonly midtransReconciliation: MidtransReconciliationService,
  ) {}

  @Post()
  async create(
    @Req() request: AuthenticatedRequest,
    @Headers("idempotency-key") idempotencyKey: string | undefined,
    @Body() dto: CreatePaymentDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    if (
      !idempotencyKey ||
      idempotencyKey.trim() !== idempotencyKey ||
      idempotencyKey.length > 255
    ) {
      throw new BadRequestException(
        "A valid Idempotency-Key header is required",
      );
    }

    const merchantId = request.user.merchantId;

    if (!merchantId) {
      throw new ForbiddenException("Merchant account required");
    }

    const result = await this.payments.create(merchantId, idempotencyKey, dto);

    response.status(result.replayed ? 200 : 201);

    return {
      ...this.serializePayment(result.payment),
      replayed: result.replayed,
    };
  }

  @Get()
  async findAll(
    @Req() request: AuthenticatedRequest,
    @Query() query: ListPaymentsQueryDto,
  ) {
    const merchantId = request.user.merchantId;

    if (!merchantId) {
      throw new ForbiddenException("Merchant account required");
    }

    const result = await this.payments.findAll(merchantId, query);

    return {
      data: result.data.map((payment) => this.serializePayment(payment)),
      pagination: result.pagination,
    };
  }

  @Put("providers/midtrans/sandbox")
  async configureMidtransSandbox(
    @Req() request: AuthenticatedRequest,
    @Body() dto: ConfigureMidtransSandboxDto,
  ): Promise<{
    configured: boolean;
    provider: PaymentProvider;
    environment: ProviderEnvironment;
    enabled: boolean;
  }> {
    const merchantId = request.user.merchantId;

    if (!merchantId) {
      throw new ForbiddenException("Merchant account required");
    }

    const config = await this.providerConfigs.configureMidtransSandbox(
      merchantId,
      dto.serverKey,
    );

    return {
      configured: true,
      provider: config.provider,
      environment: config.environment,
      enabled: config.enabled,
    };
  }

  @Get("providers/midtrans/sandbox")
  async getMidtransSandboxConfig(@Req() request: AuthenticatedRequest) {
    const merchantId = request.user.merchantId;

    if (!merchantId) {
      throw new ForbiddenException("Merchant account required");
    }

    return this.providerConfigs.getMidtransSandboxConfigStatus(merchantId);
  }

  @Post(":id/checkout")
  async checkout(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
  ): Promise<{
    paymentId: string;
    attemptId: string;
    token: string;
    redirectUrl: string;
  }> {
    const merchantId = request.user.merchantId;

    if (!merchantId) {
      throw new ForbiddenException("Merchant account required");
    }

    const serverKey =
      await this.providerConfigs.getMidtransSandboxServerKey(merchantId);

    return this.midtransSandbox.createTransaction(merchantId, id, serverKey);
  }

  @Post(":id/reconcile")
  async reconcile(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
  ): Promise<MidtransReconciliationResult> {
    const merchantId = request.user.merchantId;

    if (!merchantId) {
      throw new ForbiddenException("Merchant account required");
    }

    const serverKey =
      await this.providerConfigs.getMidtransSandboxServerKey(merchantId);

    return this.midtransReconciliation.reconcile(merchantId, id, serverKey);
  }

  @Get(":id")
  async findOne(@Req() request: AuthenticatedRequest, @Param("id") id: string) {
    const merchantId = request.user.merchantId;

    if (!merchantId) {
      throw new ForbiddenException("Merchant account required");
    }

    const payment = await this.payments.findOne(merchantId, id);

    return this.serializePayment(payment);
  }

  private serializePayment(payment: {
    amount: bigint;
    [key: string]: unknown;
  }) {
    return {
      ...payment,
      amount: payment.amount.toString(),
    };
  }
}
