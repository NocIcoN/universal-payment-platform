import { Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PassportStrategy } from "@nestjs/passport";
import { ExtractJwt, Strategy } from "passport-jwt";
import { UserRole } from "@upp/database";
import { PrismaService } from "../../prisma/prisma.service";
import { AuthenticatedUser } from "../interfaces/authenticated-user.interface";
import { getJwtAccessSecret } from "../../config/jwt.config";

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: getJwtAccessSecret(configService),
    });
  }

  async validate(payload: AuthenticatedUser): Promise<AuthenticatedUser> {
    if (
      !payload.sub ||
      !Object.values(UserRole).includes(payload.role) ||
      (payload.role === UserRole.SUPER_ADMIN && payload.merchantId !== null) ||
      (payload.role === UserRole.MERCHANT && !payload.merchantId)
    ) {
      throw new UnauthorizedException();
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        role: true,
        merchantId: true,
        isActive: true,
        merchant: {
          select: {
            status: true,
          },
        },
      },
    });

    if (!user || !user.isActive || user.role !== payload.role) {
      throw new UnauthorizedException();
    }

    if (user.role === UserRole.SUPER_ADMIN && user.merchantId !== null) {
      throw new UnauthorizedException();
    }

    if (
      user.role === UserRole.MERCHANT &&
      (!user.merchantId || user.merchant?.status !== "ACTIVE")
    ) {
      throw new UnauthorizedException();
    }

    return {
      sub: user.id,
      role: user.role,
      merchantId: user.merchantId,
    };
  }
}
