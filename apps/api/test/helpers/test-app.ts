import { randomBytes } from "node:crypto";
import { ConfigModule } from "@nestjs/config";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { Test, type TestingModuleBuilder } from "@nestjs/testing";
import { UserRole } from "@upp/database";
import * as argon2 from "argon2";
import { AuthModule } from "../../src/auth/auth.module";
import { configureApp } from "../../src/app.setup";
import { MerchantModule } from "../../src/merchants/merchant.module";
import { PrismaModule } from "../../src/prisma/prisma.module";
import { RedisModule } from "../../src/redis/redis.module";
import { PrismaService } from "../../src/prisma/prisma.service";
import { RedisService } from "../../src/redis/redis.service";
import { FakePrisma } from "./fake-prisma";
import { FakeRedisService } from "./fake-redis";
import { PaymentModule } from "../../src/payments/payment.module";

export const ALLOWED_ORIGIN = "http://localhost:3000";
export const CSRF_HEADERS = {
  Origin: ALLOWED_ORIGIN,
  "X-Requested-With": "upp-dashboard",
  "Content-Type": "application/json",
};

export interface TestContext {
  app: NestExpressApplication;
  baseUrl: string;
  prisma: FakePrisma;
  redis: FakeRedisService;
  accounts: {
    admin: { email: string; password: string; id: string };
    merchant: {
      email: string;
      password: string;
      id: string;
      merchantId: string;
    };
    merchantB: {
      email: string;
      password: string;
      id: string;
      merchantId: string;
    };
    suspended: { email: string; password: string };
  };
  close: () => Promise<void>;
}

/**
 * Boots the real AuthModule and MerchantModule with the production HTTP setup,
 * swapping only the persistence and Redis providers. Credentials are random per
 * run and never written anywhere.
 */
export async function createTestApp(
  env: Record<string, string | undefined> = {},
  options: {
    port?: number;
    configureModule?: (builder: TestingModuleBuilder) => void;
    passwords?: { admin?: string; merchant?: string };
  } = {},
): Promise<TestContext> {
  const previous: Record<string, string | undefined> = {};
  const defaults: Record<string, string | undefined> = {
    NODE_ENV: "test",
    JWT_ACCESS_SECRET: randomBytes(32).toString("hex"),
    DASHBOARD_ORIGIN: ALLOWED_ORIGIN,
    AUTH_COOKIE_SECURE: undefined,
    AUTH_COOKIE_SAMESITE: undefined,
    AUTH_COOKIE_DOMAIN: undefined,
    REDIS_URL: "redis://unused",
  };

  for (const [key, value] of Object.entries({ ...defaults, ...env })) {
    previous[key] = process.env[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }

  const prisma = new FakePrisma();
  const redis = new FakeRedisService();

  const builder = Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
      PrismaModule,
      RedisModule,
      AuthModule,
      MerchantModule,
      PaymentModule,
    ],
  })
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .overrideProvider(RedisService)
    .useValue(redis);

  options.configureModule?.(builder);
  const moduleRef = await builder.compile();

  const app = moduleRef.createNestApplication<NestExpressApplication>();
  configureApp(app);
  await app.listen(options.port ?? 0, "127.0.0.1");

  const url = await app.getUrl();
  const baseUrl = `${url.replace("[::1]", "127.0.0.1")}/api/v1`;

  const newPassword = () => randomBytes(18).toString("base64url");

  const activeMerchant = await prisma.merchant.create({
    data: {
      name: "Test Merchant A",
      slug: "test-merchant-a",
      status: "ACTIVE",
    },
  });

  const activeMerchantB = await prisma.merchant.create({
    data: {
      name: "Test Merchant B",
      slug: "test-merchant-b",
      status: "ACTIVE",
    },
  });

  const suspendedMerchant = await prisma.merchant.create({
    data: {
      name: "Test Merchant Suspended",
      slug: "test-merchant-suspended",
      status: "SUSPENDED",
    },
  });

  const admin = {
    email: "admin@example.test",
    password: options.passwords?.admin ?? newPassword(),
  };
  const merchant = {
    email: "owner@merchant-a.example.test",
    password: options.passwords?.merchant ?? newPassword(),
  };
  const suspended = {
    email: "owner@suspended.example.test",
    password: newPassword(),
  };
  const merchantB = {
    email: "owner@merchant-b.example.test",
    password: newPassword(),
  };

  const adminRow = await prisma.user.create({
    data: {
      email: admin.email,
      passwordHash: await argon2.hash(admin.password, {
        type: argon2.argon2id,
      }),
      role: UserRole.SUPER_ADMIN,
      merchantId: null,
      isActive: true,
    },
  });
  const merchantRow = await prisma.user.create({
    data: {
      email: merchant.email,
      passwordHash: await argon2.hash(merchant.password, {
        type: argon2.argon2id,
      }),
      role: UserRole.MERCHANT,
      merchantId: activeMerchant.id,
      isActive: true,
    },
  });
  const merchantBRow = await prisma.user.create({
    data: {
      email: merchantB.email,
      passwordHash: await argon2.hash(merchantB.password, {
        type: argon2.argon2id,
      }),
      role: UserRole.MERCHANT,
      merchantId: activeMerchantB.id,
      isActive: true,
    },
  });
  await prisma.user.create({
    data: {
      email: suspended.email,
      passwordHash: await argon2.hash(suspended.password, {
        type: argon2.argon2id,
      }),
      role: UserRole.MERCHANT,
      merchantId: suspendedMerchant.id,
      isActive: true,
    },
  });

  return {
    app,
    baseUrl,
    prisma,
    redis,
    accounts: {
      admin: { ...admin, id: adminRow.id },
      merchant: {
        ...merchant,
        id: merchantRow.id,
        merchantId: activeMerchant.id,
      },
      suspended,
      merchantB: {
        ...merchantB,
        id: merchantBRow.id,
        merchantId: activeMerchantB.id,
      },
    },
    close: async () => {
      await app.close();
      for (const [key, value] of Object.entries(previous)) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    },
  };
}

export function extractRefreshCookie(response: Response): {
  raw: string | undefined;
  value: string | undefined;
} {
  const raw = response.headers
    .getSetCookie()
    .find((cookie) => cookie.startsWith("upp_refresh="));
  const value = raw?.split(";")[0].slice("upp_refresh=".length);
  return { raw, value: value === "" ? undefined : value };
}

export function cookieHeader(value: string): Record<string, string> {
  return { Cookie: `upp_refresh=${value}` };
}
