import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import Redis from "ioredis";

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private readonly redis: Redis;

  constructor(configService: ConfigService) {
    const redisUrl = configService.getOrThrow<string>("REDIS_URL");

    this.redis = new Redis(redisUrl, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
    });

    this.redis.on("error", () => {
      this.logger.error("Redis connection error.");
    });
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.redis.connect();
      await this.redis.ping();

      this.logger.log("Redis connection established.");
    } catch {
      this.logger.error("Unable to establish Redis connection.");
      this.redis.disconnect();
      throw new Error("Redis is required but unavailable.");
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.redis.status === "ready") {
      await this.redis.quit();
    } else {
      this.redis.disconnect();
    }
  }

  getClient(): Redis {
    return this.redis;
  }
}
