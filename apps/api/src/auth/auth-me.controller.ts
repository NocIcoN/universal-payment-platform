import { Controller, Get, Req, Res, UseGuards } from "@nestjs/common";
import { Request, Response } from "express";
import { AuthProfile, AuthService } from "./auth.service";
import { JwtAuthGuard } from "./guards/jwt-auth.guard";
import { AuthenticatedUser } from "./interfaces/authenticated-user.interface";

@Controller("auth")
@UseGuards(JwtAuthGuard)
export class AuthMeController {
  constructor(private readonly authService: AuthService) {}

  @Get("me")
  getProfile(
    @Req() request: Request & { user: AuthenticatedUser },
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthProfile> {
    response.setHeader("Cache-Control", "no-store");

    return this.authService.getProfile(request.user.sub);
  }
}
