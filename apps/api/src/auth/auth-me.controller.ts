import { Controller, Get, Req, UseGuards } from "@nestjs/common";
import { Request } from "express";
import { JwtAuthGuard } from "./guards/jwt-auth.guard";
import { AuthenticatedUser } from "./interfaces/authenticated-user.interface";

@Controller("auth")
@UseGuards(JwtAuthGuard)
export class AuthMeController {
  @Get("me")
  getProfile(
    @Req() request: Request & { user: AuthenticatedUser },
  ): AuthenticatedUser {
    return request.user;
  }
}
