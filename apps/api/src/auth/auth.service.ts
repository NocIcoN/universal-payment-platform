import { Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { UserRole } from "@upp/database";
import * as argon2 from "argon2";
import { PrismaService } from "../prisma/prisma.service";
import { LoginDto } from "./dto/login.dto";
import { getJwtAccessSecret } from "../config/jwt.config";
import { LoginRateLimitService } from "./login-rate-limit.service";
import {
  generateRefreshToken,
  hashRefreshToken,
  REFRESH_TOKEN_TTL_MS,
} from "./utils/refresh-token.util";

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: "Bearer";
  expiresIn: number;
  user: {
    id: string;
    email: string;
    role: UserRole;
    merchantId: string | null;
  };
}

export interface RefreshResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: "Bearer";
  expiresIn: number;
}

/**
 * What the HTTP layer may return to the browser. The refresh token is
 * delivered only as an HttpOnly cookie and never appears in a response body.
 */
export type LoginResponseBody = Omit<LoginResponse, "refreshToken">;
export type RefreshResponseBody = Omit<RefreshResponse, "refreshToken">;

export interface AuthProfile {
  id: string;
  email: string;
  role: UserRole;
  merchantId: string | null;
  merchant: {
    id: string;
    name: string;
    slug: string;
    status: string;
  } | null;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly loginRateLimitService: LoginRateLimitService,
  ) {}

  private async generateAccessToken(user: {
    id: string;
    role: UserRole;
    merchantId: string | null;
  }): Promise<string> {
    return this.jwtService.signAsync(
      {
        sub: user.id,
        role: user.role,
        merchantId: user.merchantId,
      },
      {
        secret: getJwtAccessSecret(this.configService),
        expiresIn: "15m",
      },
    );
  }

  async login(dto: LoginDto, ip: string): Promise<LoginResponse> {
    const email = dto.email.trim().toLowerCase();

    // Atomic rate-limit check and attempt reservation.
    await this.loginRateLimitService.consumeAttempt(email, ip);

    const user = await this.prisma.user.findUnique({
      where: { email },
      include: {
        merchant: {
          select: {
            id: true,
            status: true,
          },
        },
      },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException("Invalid email or password");
    }

    let passwordIsValid = false;

    try {
      passwordIsValid = await argon2.verify(user.passwordHash, dto.password);
    } catch {
      passwordIsValid = false;
    }

    if (!passwordIsValid) {
      throw new UnauthorizedException("Invalid email or password");
    }

    if (user.role === UserRole.SUPER_ADMIN) {
      if (user.merchantId !== null) {
        throw new UnauthorizedException("Invalid account configuration");
      }
    } else if (user.role === UserRole.MERCHANT) {
      if (
        !user.merchantId ||
        !user.merchant ||
        user.merchant.status !== "ACTIVE"
      ) {
        throw new UnauthorizedException("Invalid email or password");
      }
    } else {
      throw new UnauthorizedException("Invalid account configuration");
    }

    const refreshToken = generateRefreshToken();
    const familyId = generateRefreshToken();

    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_MS);

    const accessToken = await this.generateAccessToken({
      id: user.id,
      role: user.role,
      merchantId: user.merchantId,
    });

    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        familyId,
        tokenHash: hashRefreshToken(refreshToken),
        expiresAt,
      },
    });

    return {
      accessToken,
      refreshToken,
      tokenType: "Bearer",
      expiresIn: 900,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        merchantId: user.merchantId,
      },
    };
  }

  async refresh(refreshToken: string): Promise<RefreshResponse> {
    const tokenHash = hashRefreshToken(refreshToken);
    const now = new Date();

    const storedToken = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: {
        user: {
          include: {
            merchant: {
              select: {
                id: true,
                status: true,
              },
            },
          },
        },
      },
    });

    if (!storedToken) {
      throw new UnauthorizedException("Invalid refresh token");
    }

    // Reuse detection: token yang sudah pernah digunakan.
    if (storedToken.usedAt) {
      await this.prisma.refreshToken.updateMany({
        where: {
          familyId: storedToken.familyId,
          revokedAt: null,
        },
        data: {
          revokedAt: now,
        },
      });

      throw new UnauthorizedException("Refresh token reuse detected");
    }

    if (storedToken.revokedAt || storedToken.expiresAt <= now) {
      throw new UnauthorizedException("Invalid refresh token");
    }

    const user = storedToken.user;

    if (!user.isActive) {
      throw new UnauthorizedException("Inactive account");
    }

    if (user.role === UserRole.SUPER_ADMIN) {
      if (user.merchantId !== null) {
        throw new UnauthorizedException("Invalid account configuration");
      }
    } else if (user.role === UserRole.MERCHANT) {
      if (
        !user.merchantId ||
        !user.merchant ||
        user.merchant.status !== "ACTIVE"
      ) {
        throw new UnauthorizedException("Inactive merchant");
      }
    } else {
      throw new UnauthorizedException("Invalid account configuration");
    }

    const newRefreshToken = generateRefreshToken();
    const newTokenHash = hashRefreshToken(newRefreshToken);
    const newExpiresAt = new Date(now.getTime() + REFRESH_TOKEN_TTL_MS);

    const accessToken = await this.generateAccessToken({
      id: user.id,
      role: user.role,
      merchantId: user.merchantId,
    });

    const rotation = await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.refreshToken.updateMany({
        where: {
          id: storedToken.id,
          usedAt: null,
          revokedAt: null,
          expiresAt: { gt: now },
        },
        data: {
          usedAt: now,
        },
      });

      if (claimed.count !== 1) {
        return false;
      }

      const replacement = await tx.refreshToken.create({
        data: {
          userId: user.id,
          familyId: storedToken.familyId,
          tokenHash: newTokenHash,
          expiresAt: newExpiresAt,
        },
      });

      await tx.refreshToken.update({
        where: { id: storedToken.id },
        data: {
          replacedById: replacement.id,
        },
      });

      return true;
    });

    if (!rotation) {
      const currentToken = await this.prisma.refreshToken.findUnique({
        where: { id: storedToken.id },
        select: {
          usedAt: true,
          familyId: true,
        },
      });

      if (currentToken?.usedAt) {
        await this.prisma.refreshToken.updateMany({
          where: {
            familyId: currentToken.familyId,
            revokedAt: null,
          },
          data: {
            revokedAt: new Date(),
          },
        });
      }

      throw new UnauthorizedException("Invalid refresh token");
    }

    return {
      accessToken,
      refreshToken: newRefreshToken,
      tokenType: "Bearer",
      expiresIn: 900,
    };
  }

  /**
   * Revokes every active token in the presented token's family.
   *
   * Idempotent for tokens that are definitively dead: an unknown, expired, used,
   * or already-revoked token resolves successfully because the session it
   * belonged to can no longer be used. Infrastructure errors (for example a
   * database outage) are deliberately not caught: the caller must not treat a
   * failed revocation as a completed logout.
   */
  async logout(refreshToken: string): Promise<{ success: true }> {
    const tokenHash = hashRefreshToken(refreshToken);

    const storedToken = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      select: {
        familyId: true,
      },
    });

    if (storedToken) {
      await this.prisma.refreshToken.updateMany({
        where: {
          familyId: storedToken.familyId,
          revokedAt: null,
        },
        data: {
          revokedAt: new Date(),
        },
      });
    }
    return { success: true };
  }

  async getProfile(userId: string): Promise<AuthProfile> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        role: true,
        merchantId: true,
        isActive: true,
        merchant: {
          select: {
            id: true,
            name: true,
            slug: true,
            status: true,
          },
        },
      },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException();
    }

    return {
      id: user.id,
      email: user.email,
      role: user.role,
      merchantId: user.merchantId,
      merchant: user.merchant,
    };
  }
}
