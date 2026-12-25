import { afterEach, describe, expect, it, vi } from "vitest";
import { listPayments } from "@/lib/api/payments";
import { formatAmount, presentPaymentStatus } from "@/lib/payments";
import { jsonResponse, mockFetch } from "./helpers";

afterEach(() => vi.unstubAllGlobals());

describe("payments", () => {
  it("formats large amounts without losing precision", () => {
    expect(formatAmount("9007199254740993", "IDR")).toBe("Rp 9.007.199.254.740.993");
    expect(formatAmount("1.5", "IDR")).toBe("—");
    expect(formatAmount("100", "USD")).toBe("USD 100 (minor units)");
  });

  it("never presents unknown states as success", () => {
    expect(presentPaymentStatus("UNKNOWN")).toEqual({ label: "Not yet known", tone: "warning" });
    expect(presentPaymentStatus("SETTLED").tone).toBe("neutral");
  });

  it("sends pagination and status to the API", async () => {
    const fetch = mockFetch(() => jsonResponse(200, { data: [], pagination: {} }));
    await listPayments({ page: 2, limit: 20, status: "FAILED" });
    expect(String(fetch.mock.calls[0]?.[0])).toContain("/payments?page=2&limit=20&status=FAILED");
  });
});
