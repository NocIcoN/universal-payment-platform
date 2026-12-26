import { IsString, MaxLength, MinLength } from "class-validator";

export class ConfigureMidtransSandboxDto {
  @IsString()
  @MinLength(1)
  @MaxLength(512)
  serverKey!: string;
}
