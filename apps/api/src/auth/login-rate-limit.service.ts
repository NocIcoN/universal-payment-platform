import {
  HttpException,
  HttpStatus,
  Injectable,
  ServiceUnavailableException,
} from "@nestjs/common";
import { createHash } from "node:crypto";
import { RedisService } from "../redis/redis.service";

const WINDOW_SECONDS = 15 * 60;
const EMAIL_IP_LIMIT = 5;
const IP_LIMIT = 30;

const CHECK_AND_INCREMENT_SCRIPT = `
  local emailIpCount = redis.call('INCR', KEYS[1])
  if emailIpCount == 1 then
    redis.call('EXPIRE', KEYS[1], ARGV[1])
  end

  local ipCount = redis.call('INCR', KEYS[2])
  if ipCount == 1 then
    redis.call('EXPIRE', KEYS[2], ARGV[1])
  end

  if emailIpCount > tonumber(ARGV[2]) or ipCount > tonumber(ARGV[3]) then
    return {0, emailIpCount, ipCount}
  end

  return {1, emailIpCount, ipCount}
`;

@Injectable()
export class LoginRateLimitService {
  constructor(private readonly redisService: RedisService) {}

  private getKeys(email: string, ip: string): [string, string] {
    const emailIpHash = createHash("sha256")
      .update(`${email}:${ip}`)
      .digest("hex");

    const ipHash = createHash("sha256").update(ip).digest("hex");

    return [`upp:login:email-ip:${emailIpHash}`, `upp:login:ip:${ipHash}`];
  }

  async consumeAttempt(email: string, ip: string): Promise<void> {
    const [emailIpKey, ipKey] = this.getKeys(email, ip);

    try {
      const result = (await this.redisService
        .getClient()
        .eval(
          CHECK_AND_INCREMENT_SCRIPT,
          2,
          emailIpKey,
          ipKey,
          String(WINDOW_SECONDS),
          String(EMAIL_IP_LIMIT),
          String(IP_LIMIT),
        )) as [number, number, number];

      const [allowed] = result;

      if (Number(allowed) !== 1) {
        throw new HttpException(
          "Too many login attempts. Please try again later.",
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      throw new ServiceUnavailableException(
        "Authentication service is temporarily unavailable.",
      );
    }
  }
}
