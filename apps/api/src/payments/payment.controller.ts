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
} from "@nestjs/common";
import { UserRole } from "@upp/database";
import type { Request, Response } from "express";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { RolesGuard } from "../auth/guards/roles.guard";
import { Roles } from "../auth/decorators/roles.decorator";
import type { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { CreatePaymentDto } from "./dto/create-payment.dto";
import { ListPaymentsQueryDto } from "./dto/list-payments-query.dto";
import { PaymentService } from "./payment.service";

type AuthenticatedRequest = Request & {
  user: AuthenticatedUser;
};

@Controller("payments")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.MERCHANT)
export class PaymentController {
  constructor(private readonly payments: PaymentService) {}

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
