import { Type } from 'class-transformer';
import { IsEnum, IsOptional, IsString, MaxLength, Max, Min } from 'class-validator';
import { MerchantStatus } from '@upp/database';

export class ListMerchantsQueryDto {
  @IsOptional()
  @Type(() => Number)
  @Min(1)
  @Max(100)
  page = 1;

  @IsOptional()
  @Type(() => Number)
  @Min(1)
  @Max(100)
  limit = 20;

  @IsOptional()
  @IsEnum(MerchantStatus)
  status?: MerchantStatus;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}
