import { apiRequest } from "./client";
import type {
  AdminSummary,
  MerchantSummary,
  Paginated,
  Payment,
  PaymentStatus,
} from "./types";

export function listPayments(
  params: { page?: number; limit?: number; status?: PaymentStatus },
  signal?: AbortSignal,
): Promise<Paginated<Payment>> {
  return apiRequest<Paginated<Payment>>("/payments", {
    query: { ...params },
    signal,
  });
}

export function getPayment(id: string, signal?: AbortSignal): Promise<Payment> {
  return apiRequest<Payment>(`/payments/${encodeURIComponent(id)}`, { signal });
}

export function getAdminSummary(signal?: AbortSignal): Promise<AdminSummary> {
  return apiRequest<AdminSummary>("/dashboard/admin/summary", { signal });
}

export function getMerchantSummary(
  signal?: AbortSignal,
): Promise<MerchantSummary> {
  return apiRequest<MerchantSummary>("/dashboard/merchant/summary", { signal });
}

export function createPayment(
  input: import("./types").CreatePaymentInput,
  idempotencyKey: string,
  signal?: AbortSignal,
): Promise<import("./types").CreatePaymentResponse> {
  return apiRequest<import("./types").CreatePaymentResponse>("/payments", {
    method: "POST",
    body: input,
    idempotencyKey,
    signal,
  });
}

export function prepareMidtransCheckout(
  paymentId: string,
  signal?: AbortSignal,
): Promise<import("./types").MidtransCheckoutResponse> {
  return apiRequest<import("./types").MidtransCheckoutResponse>(
    `/payments/${encodeURIComponent(paymentId)}/checkout`,
    { method: "POST", signal },
  );
}

export function reconcileMidtransPayment(
  paymentId: string,
  signal?: AbortSignal,
): Promise<import("./types").MidtransReconciliationResponse> {
  return apiRequest<import("./types").MidtransReconciliationResponse>(
    `/payments/${encodeURIComponent(paymentId)}/reconcile`,
    { method: "POST", signal },
  );
}
