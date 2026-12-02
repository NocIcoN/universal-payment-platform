import { Module } from '@nestjs/common';
import { MerchantController } from './merchant.controller';
import { MerchantService } from './merchant.service';
import { SuperAdminBootstrapGuard } from './super-admin-bootstrap.guard';

@Module({
  controllers: [MerchantController],
  providers: [MerchantService, SuperAdminBootstrapGuard],
})
export class MerchantModule {}
