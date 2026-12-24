import {
  Controller,
  HttpCode,
  Post,
  Body,
  Req,
  Res,
  ServiceUnavailableException,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import { Request, Response } from "express";
import {
  AuthService,
  LoginResponseBody,
  RefreshResponseBody,
} from "./auth.service";
import { RefreshCookieService } from "./cookies/refresh-cookie.service";
import { LoginDto } from "./dto/login.dto";
import { CsrfOriginGuard } from "./guards/csrf-origin.guard";

/**
 * Responses from these routes carry credentials, so they must never be stored
 * by the browser or an intermediary cache.
 */
function markUncacheable(response: Response): void {
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("Pragma", "no-cache");
}

@Controller("auth")
@UseGuards(CsrfOriginGuard)
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly refreshCookie: RefreshCookieService,
  ) {}

  @Post("login")
  @HttpCode(200)
  async login(
    @Body() dto: LoginDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<LoginResponseBody> {
    markUncacheable(response);

    const ip = request.ip ?? request.socket.remoteAddress;

    if (!ip) {
      throw new ServiceUnavailableException(
        "Unable to determine client IP address.",
      );
    }

    const { refreshToken, ...body } = await this.authService.login(dto, ip);
    this.refreshCookie.set(response, refreshToken);

    return body;
  }

  @Post("refresh")
  @HttpCode(200)
  async refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<RefreshResponseBody> {
    markUncacheable(response);

    const presented = this.refreshCookie.read(request);

    if (!presented) {
      this.refreshCookie.clear(response);
      throw new UnauthorizedException("Invalid refresh token");
    }

    try {
      const { refreshToken, ...body } =
        await this.authService.refresh(presented);
      this.refreshCookie.set(response, refreshToken);

      return body;
    } catch (error) {
      // A rejected token is never useful again, so do not leave it in the
      // browser. Infrastructure failures keep the cookie so a retry can work.
      if (error instanceof UnauthorizedException) {
        this.refreshCookie.clear(response);
      }

      throw error;
    }
  }

  @Post("logout")
  @HttpCode(200)
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<{ success: true }> {
    markUncacheable(response);

    const presented = this.refreshCookie.read(request);

    if (presented) {
      // Revocation must succeed before the browser copy is removed. If the
      // database fails, the error propagates and the cookie stays, so the
      // client still holds the credential for a retry. Clearing it here would
      // leave a live server-side session that nobody can revoke.
      //
      // A token that is unknown, expired, or already revoked is not a failure:
      // there is nothing left to revoke, so this resolves and the stale cookie
      // is removed below.
      await this.authService.logout(presented);
    }

    // Reached only when there was no cookie to revoke (or it was malformed), or
    // when revocation has been committed.
    this.refreshCookie.clear(response);

    return { success: true };
  }
}
