
import {
  IsObject,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from "class-validator";

export class CreatePaymentDto {
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  orderReference!: string;

  // String digunakan agar nominal BigInt tidak kehilangan presisi JSON.
  @IsString()
  @Matches(/^[1-9]\d{0,17}$/, {
    message: "amount must be a positive integer string",
  })
  amount!: string;

  @IsString()
  @Matches(/^[A-Z]{3}$/, {
    message: "currency must be a 3-letter uppercase code",
  })
  currency!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}
