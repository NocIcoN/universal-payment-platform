import {
  Body,
  Controller,
  Get,
  Param,
  ParseCuidPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CreateMerchantDto } from './dto/create-merchant.dto';
import { ListMerchantsQueryDto } from './dto/list-merchants-query.dto';
import { UpdateMerchantDto } from './dto/update-merchant.dto';
import { UpdateMerchantStatusDto } from './dto/update-merchant-status.dto';
import { MerchantService } from './merchant.service';
import { SuperAdminBootstrapGuard } from './super-admin-bootstrap.guard';

@Controller('merchants')
@UseGuards(SuperAdminBootstrapGuard)
export class MerchantController {
  constructor(private readonly merchants: MerchantService) {}

  @Post()
  create(@Body() dto: CreateMerchantDto) {
    return this.merchants.create(dto);
  }

  @Get()
  findAll(@Query() query: ListMerchantsQueryDto) {
    return this.merchants.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id', new ParseCuidPipe()) id: string) {
    return this.merchants.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id', new ParseCuidPipe()) id: string,
    @Body() dto: UpdateMerchantDto,
  ) {
    return this.merchants.update(id, dto);
  }

  @Patch(':id/status')
  updateStatus(
    @Param('id', new ParseCuidPipe()) id: string,
    @Body() dto: UpdateMerchantStatusDto,
  ) {
    return this.merchants.updateStatus(id, dto.status);
  }
}
