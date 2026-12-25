export type MidtransTransactionStatus = {
  orderId: string;
  transactionStatus: string;
  transactionId?: string;
  fraudStatus?: string;
  statusCode?: string;
  grossAmount?: string;
};

export class MidtransStatusError extends Error {
  constructor(
    public readonly code:
      | "NOT_FOUND"
      | "PROVIDER_REJECTED"
      | "PROVIDER_UNAVAILABLE"
      | "INVALID_RESPONSE"
      | "REQUEST_FAILED",
  ) {
    super(code);
    this.name = "MidtransStatusError";
  }
}

const STATUS_SANDBOX_URL = "https://api.sandbox.midtrans.com/v2";

export class MidtransStatusClient {
  constructor(private readonly fetcher: typeof fetch = fetch) {}

  async getTransactionStatus(
    orderId: string,
    serverKey: string,
  ): Promise<MidtransTransactionStatus> {
    if (!orderId.trim() || !serverKey.trim()) {
      throw new Error("Midtrans order ID and server key are required");
    }

    let response: Response;

    try {
      response = await this.fetcher(
        `${STATUS_SANDBOX_URL}/${encodeURIComponent(orderId)}/status`,
        {
          method: "GET",
          headers: {
            Accept: "application/json",
            Authorization: `Basic ${Buffer.from(`${serverKey}:`).toString("base64")}`,
          },
          signal: AbortSignal.timeout(10000),
          redirect: "error",
        },
      );
    } catch {
      throw new MidtransStatusError("REQUEST_FAILED");
    }

    if (response.status === 404) {
      throw new MidtransStatusError("NOT_FOUND");
    }

    if (!response.ok) {
      throw new MidtransStatusError(
        response.status >= 500 ? "PROVIDER_UNAVAILABLE" : "PROVIDER_REJECTED",
      );
    }

    let data: unknown;
    try {
      data = await response.json();
    } catch {
      throw new MidtransStatusError("INVALID_RESPONSE");
    }

    if (
      typeof data !== "object" ||
      data === null ||
      !("order_id" in data) ||
      data.order_id !== orderId ||
      !("transaction_status" in data) ||
      typeof data.transaction_status !== "string" ||
      !data.transaction_status.trim()
    ) {
      throw new MidtransStatusError("INVALID_RESPONSE");
    }

    return {
      orderId: data.order_id,
      transactionStatus: data.transaction_status,
      transactionId:
        "transaction_id" in data && typeof data.transaction_id === "string"
          ? data.transaction_id
          : undefined,
      fraudStatus:
        "fraud_status" in data && typeof data.fraud_status === "string"
          ? data.fraud_status
          : undefined,
      statusCode:
        "status_code" in data && typeof data.status_code === "string"
          ? data.status_code
          : undefined,
      grossAmount:
        "gross_amount" in data && typeof data.gross_amount === "string"
          ? data.gross_amount
          : undefined,
    };
  }
}
