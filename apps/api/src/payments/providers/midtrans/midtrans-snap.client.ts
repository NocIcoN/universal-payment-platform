import type { MidtransSnapPayload } from "./midtrans-snap-payload";

export type MidtransSnapResult = {
  token: string;
  redirectUrl: string;
};

export class MidtransSnapError extends Error {
  constructor(
    public readonly code:
      | "PROVIDER_REJECTED"
      | "PROVIDER_UNAVAILABLE"
      | "INVALID_RESPONSE"
      | "REQUEST_FAILED",
  ) {
    super(code);
    this.name = "MidtransSnapError";
  }
}

const SNAP_SANDBOX_URL =
  "https://app.sandbox.midtrans.com/snap/v1/transactions";

export class MidtransSnapClient {
  constructor(private readonly fetcher: typeof fetch = fetch) {}

  async createTransaction(
    payload: MidtransSnapPayload,
    serverKey: string,
  ): Promise<MidtransSnapResult> {
    if (!serverKey.trim()) {
      throw new Error("Midtrans server key is required");
    }

    let response: Response;

    try {
      response = await this.fetcher(SNAP_SANDBOX_URL, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          Authorization: `Basic ${Buffer.from(`${serverKey}:`).toString("base64")}`,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(10000),
        redirect: "error",
      });
    } catch {
      throw new MidtransSnapError("REQUEST_FAILED");
    }

    if (!response.ok) {
      throw new MidtransSnapError(
        response.status >= 500 ? "PROVIDER_UNAVAILABLE" : "PROVIDER_REJECTED",
      );
    }

    let data: unknown;
    try {
      data = await response.json();
    } catch {
      throw new MidtransSnapError("INVALID_RESPONSE");
    }

    if (
      typeof data !== "object" ||
      data === null ||
      !("token" in data) ||
      typeof data.token !== "string" ||
      !data.token.trim() ||
      !("redirect_url" in data) ||
      typeof data.redirect_url !== "string" ||
      !data.redirect_url.trim()
    ) {
      throw new MidtransSnapError("INVALID_RESPONSE");
    }

    return {
      token: data.token,
      redirectUrl: data.redirect_url,
    };
  }
}
