import { IsEnum } from 'class-validator';
import { MerchantStatus } from '@upp/database';

export class UpdateMerchantStatusDto {
  @IsEnum(MerchantStatus)
  status!: MerchantStatus;
}
