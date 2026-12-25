/** Redis stand-in that reproduces the login rate-limit script's counting. */
export class FakeRedisService {
  unavailable = false;

  reset(): void {
    this.counters.clear();
    this.unavailable = false;
  }

  private readonly counters = new Map<string, number>();

  getClient() {
    return {
      eval: async (
        _script: string,
        _numKeys: number,
        emailIpKey: string,
        ipKey: string,
        _window: string,
        emailIpLimit: string,
        ipLimit: string,
      ): Promise<[number, number, number]> => {
        if (this.unavailable) {
          throw new Error("connection refused");
        }

        const emailIp = (this.counters.get(emailIpKey) ?? 0) + 1;
        const ip = (this.counters.get(ipKey) ?? 0) + 1;
        this.counters.set(emailIpKey, emailIp);
        this.counters.set(ipKey, ip);

        const allowed =
          emailIp > Number(emailIpLimit) || ip > Number(ipLimit) ? 0 : 1;
        return [allowed, emailIp, ip];
      },
    };
  }
}
