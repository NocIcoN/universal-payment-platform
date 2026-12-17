import {
  Body,
  Controller,
  Post,
  Req,
  ServiceUnavailableException,
} from "@nestjs/common";
import { Request } from "express";
import { AuthService, LoginResponse, RefreshResponse } from "./auth.service";
import { LoginDto } from "./dto/login.dto";
import { RefreshTokenDto } from "./dto/refresh-token.dto";
import { LogoutDto } from "./dto/logout.dto";

@Controller("auth")
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post("login")
  login(
    @Body() dto: LoginDto,
    @Req() request: Request,
  ): Promise<LoginResponse> {
    const ip = request.ip ?? request.socket.remoteAddress;

    if (!ip) {
      throw new ServiceUnavailableException(
        "Unable to determine client IP address.",
      );
    }

    return this.authService.login(dto, ip);
  }

  @Post("refresh")
  refresh(@Body() dto: RefreshTokenDto): Promise<RefreshResponse> {
    return this.authService.refresh(dto.refreshToken);
  }

  @Post("logout")
  logout(@Body() dto: LogoutDto): Promise<{ success: true }> {
    return this.authService.logout(dto.refreshToken);
  }
}
