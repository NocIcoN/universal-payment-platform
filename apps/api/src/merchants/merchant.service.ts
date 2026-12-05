
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { MerchantStatus, Prisma } from '@upp/database';
import { PrismaService } from '../prisma/prisma.service';
import { CreateMerchantDto } from './dto/create-merchant.dto';
import { ListMerchantsQueryDto } from './dto/list-merchants-query.dto';
import { UpdateMerchantDto } from './dto/update-merchant.dto';

type MerchantRecord = Prisma.MerchantGetPayload<{}>;

export type MerchantListResult = {
  data: MerchantRecord[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

@Injectable()
export class MerchantService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateMerchantDto): Promise<MerchantRecord> {
    try {
      return await this.prisma.merchant.create({
        data: {
          name: dto.name,
          slug: dto.slug,
          legalName: dto.legalName,
          contactEmail: dto.contactEmail,
          phone: dto.phone,
          website: dto.website,
          status: MerchantStatus.PENDING,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'A merchant with this slug already exists',
        );
      }

      throw error;
    }
  }

  async findAll(
    query: ListMerchantsQueryDto,
  ): Promise<MerchantListResult> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const where: Prisma.MerchantWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: 'insensitive' } },
              { slug: { contains: query.search, mode: 'insensitive' } },
              { legalName: { contains: query.search, mode: 'insensitive' } },
              {
                contactEmail: {
                  contains: query.search,
                  mode: 'insensitive',
                },
              },
            ],
          }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.merchant.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.merchant.count({ where }),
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

  async findOne(id: string): Promise<MerchantRecord> {
    const merchant = await this.prisma.merchant.findUnique({
      where: { id },
    });

    if (!merchant) {
      throw new NotFoundException('Merchant not found');
    }

    return merchant;
  }

  async update(
    id: string,
    dto: UpdateMerchantDto,
  ): Promise<MerchantRecord> {
    await this.findOne(id);

    return this.prisma.merchant.update({
      where: { id },
      data: dto,
    });
  }

  async updateStatus(
    id: string,
    status: MerchantStatus,
  ): Promise<MerchantRecord> {
    await this.findOne(id);

    return this.prisma.merchant.update({
      where: { id },
      data: { status },
    });
  }
}
