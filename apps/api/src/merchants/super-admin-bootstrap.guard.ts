import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { timingSafeEqual } from 'node:crypto';
import type { Request } from 'express';

@Injectable()
export class SuperAdminBootstrapGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const expected = this.config.get<string>('SUPER_ADMIN_BOOTSTRAP_TOKEN');
    const request = context.switchToHttp().getRequest<Request>();
    const supplied = request.header('x-super-admin-token');

    if (
      !expected ||
      expected.length < 32 ||
      !supplied ||
      supplied.length !== expected.length ||
      !timingSafeEqual(Buffer.from(supplied), Buffer.from(expected))
    ) {
      throw new UnauthorizedException('Valid Super Admin bootstrap token required');
    }

    return true;
  }
}
