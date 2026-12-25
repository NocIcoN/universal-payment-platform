import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Request, Response } from "express";
import {
  AuthCookieConfig,
  getAuthCookieConfig,
} from "../../config/auth-cookie.config";
import { readCookie } from "../utils/cookie-header.util";
import { REFRESH_TOKEN_TTL_MS } from "../utils/refresh-token.util";

const MIN_TOKEN_LENGTH = 32;
const MAX_TOKEN_LENGTH = 256;

@Injectable()
export class RefreshCookieService {
  private readonly config: AuthCookieConfig;

  constructor(configService: ConfigService) {
    // Evaluated once at startup so an unsafe configuration stops the API from
    // booting instead of failing on the first login.
    this.config = getAuthCookieConfig(configService);
  }

  set(response: Response, refreshToken: string): void {
    response.cookie(this.config.name, refreshToken, {
      httpOnly: true,
      secure: this.config.secure,
      sameSite: this.config.sameSite,
      path: this.config.path,
      maxAge: REFRESH_TOKEN_TTL_MS,
      ...(this.config.domain ? { domain: this.config.domain } : {}),
    });
  }

  /**
   * Attributes must match those used in set(), otherwise the browser keeps the
   * original cookie.
   */
  clear(response: Response): void {
    response.clearCookie(this.config.name, {
      httpOnly: true,
      secure: this.config.secure,
      sameSite: this.config.sameSite,
      path: this.config.path,
      ...(this.config.domain ? { domain: this.config.domain } : {}),
    });
  }

  read(request: Request): string | undefined {
    const token = readCookie(request.headers.cookie, this.config.name);

    if (
      !token ||
      token.length < MIN_TOKEN_LENGTH ||
      token.length > MAX_TOKEN_LENGTH
    ) {
      return undefined;
    }

    return token;
  }
}
