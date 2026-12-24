
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@upp/database";
type Payment = Prisma.PaymentGetPayload<{}>;
import { PrismaService } from "../prisma/prisma.service";
import { CreatePaymentDto } from "./dto/create-payment.dto";
import { ListPaymentsQueryDto } from "./dto/list-payments-query.dto";
import { createPaymentRequestHash } from "./utils/payment-request-hash.util";

export type CreatePaymentResult = {
  payment: Payment;
  replayed: boolean;
};

export type PaymentListResult = {
  data: Payment[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

@Injectable()
export class PaymentService {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    merchantId: string,
    idempotencyKey: string,
    dto: CreatePaymentDto,
  ): Promise<CreatePaymentResult> {
    const requestHash = createPaymentRequestHash(dto);

    const existing = await this.findByIdempotencyKey(
      merchantId,
      idempotencyKey,
    );

    if (existing) {
      return this.resolveReplay(existing, requestHash);
    }

    try {
      const payment = await this.prisma.payment.create({
        data: {
          merchantId,
          idempotencyKey,
          requestHash,
          orderReference: dto.orderReference,
          amount: BigInt(dto.amount),
          currency: dto.currency,
          description: dto.description,
          metadata: dto.metadata as Prisma.InputJsonValue | undefined,
        },
      });

      return { payment, replayed: false };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        // A concurrent request may have won the unique-key race.
        const winner = await this.findByIdempotencyKey(
          merchantId,
          idempotencyKey,
        );

        if (winner) {
          return this.resolveReplay(winner, requestHash);
        }
      }

      throw error;
    }
  }

  async findAll(
    merchantId: string,
    query: ListPaymentsQueryDto,
  ): Promise<PaymentListResult> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const where: Prisma.PaymentWhereInput = {
      merchantId,
      ...(query.status ? { status: query.status } : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.payment.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.payment.count({ where }),
    ]);

    return {
      data: items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(
    merchantId: string,
    paymentId: string,
  ): Promise<Payment> {
    const payment = await this.prisma.payment.findFirst({
      where: {
        id: paymentId,
        merchantId,
      },
    });

    if (!payment) {
      throw new NotFoundException("Payment not found");
    }

    return payment;
  }

  private async findByIdempotencyKey(
    merchantId: string,
    idempotencyKey: string,
  ): Promise<Payment | null> {
    return this.prisma.payment.findFirst({
      where: {
        merchantId,
        idempotencyKey,
      },
    });
  }

  private resolveReplay(
    payment: Payment,
    requestHash: string,
  ): CreatePaymentResult {
    if (payment.requestHash !== requestHash) {
      throw new ConflictException(
        "Idempotency key has already been used with a different request",
      );
    }

    return { payment, replayed: true };
  }
}
