import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Request } from "express";
import { getDashboardOrigins } from "../../config/dashboard-origins.config";

export const CSRF_HEADER_NAME = "x-requested-with";
export const CSRF_HEADER_VALUE = "upp-dashboard";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * CSRF defence for endpoints that read or set the refresh cookie.
 *
 * HttpOnly and SameSite stop script access and most cross-site sends, but they
 * are not the whole answer, so every state-changing auth request must also:
 *
 * 1. carry an Origin header that exactly matches an allowed dashboard origin
 *    (browsers always send Origin on cross-origin and same-origin POSTs), and
 * 2. carry a custom header. A cross-site page cannot set it without a CORS
 *    preflight, and the preflight is only approved for the allowed origins.
 *
 * Requests without an Origin are rejected: the dashboard is the only intended
 * client of cookie-authenticated routes, and non-browser clients have no CSRF
 * exposure and no need for the cookie.
 */
@Injectable()
export class CsrfOriginGuard implements CanActivate {
  private readonly allowedOrigins: ReadonlySet<string>;

  constructor(configService: ConfigService) {
    this.allowedOrigins = new Set(getDashboardOrigins(configService));
  }

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();

    if (SAFE_METHODS.has(request.method.toUpperCase())) {
      return true;
    }

    const origin = request.headers.origin;

    if (typeof origin !== "string" || !this.allowedOrigins.has(origin)) {
      throw new ForbiddenException("Cross-site request rejected.");
    }

    if (request.headers[CSRF_HEADER_NAME] !== CSRF_HEADER_VALUE) {
      throw new ForbiddenException("Cross-site request rejected.");
    }

    return true;
  }
}
