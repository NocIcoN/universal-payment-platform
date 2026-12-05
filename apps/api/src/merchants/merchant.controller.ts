
import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import type { MerchantStatus } from '@upp/database';
import type { MerchantListResult } from './merchant.service';
import { CreateMerchantDto } from './dto/create-merchant.dto';
import { ListMerchantsQueryDto } from './dto/list-merchants-query.dto';
import { UpdateMerchantDto } from './dto/update-merchant.dto';
import { UpdateMerchantStatusDto } from './dto/update-merchant-status.dto';
import { MerchantService } from './merchant.service';
import { SuperAdminBootstrapGuard } from './super-admin-bootstrap.guard';

type MerchantRecord = Awaited<
  ReturnType<MerchantService['findOne']>
>;

@Controller('merchants')
@UseGuards(SuperAdminBootstrapGuard)
export class MerchantController {
  constructor(private readonly merchants: MerchantService) {}

  @Post()
  create(@Body() dto: CreateMerchantDto): Promise<MerchantRecord> {
    return this.merchants.create(dto);
  }

  @Get()
  findAll(
    @Query() query: ListMerchantsQueryDto,
  ): Promise<MerchantListResult> {
    return this.merchants.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id') id: string): Promise<MerchantRecord> {
    return this.merchants.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateMerchantDto,
  ): Promise<MerchantRecord> {
    return this.merchants.update(id, dto);
  }

  @Patch(':id/status')
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateMerchantStatusDto,
  ): Promise<MerchantRecord> {
    return this.merchants.updateStatus(id, dto.status);
  }
}
