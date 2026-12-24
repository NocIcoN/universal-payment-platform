import { apiRequest } from "./client";
import type { Merchant, MerchantStatus, Paginated } from "./types";

export interface ListMerchantsParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: MerchantStatus;
}

export interface CreateMerchantInput {
  name: string;
  slug: string;
  legalName?: string;
  contactEmail?: string;
  phone?: string;
  website?: string;
}

export interface UpdateMerchantInput {
  name?: string;
  legalName?: string;
  contactEmail?: string;
  phone?: string;
  website?: string;
}

export function listMerchants(
  params: ListMerchantsParams,
  signal?: AbortSignal,
): Promise<Paginated<Merchant>> {
  return apiRequest<Paginated<Merchant>>("/merchants", {
    query: { ...params },
    signal,
  });
}

export function getMerchant(id: string, signal?: AbortSignal): Promise<Merchant> {
  return apiRequest<Merchant>(`/merchants/${encodeURIComponent(id)}`, { signal });
}

export function createMerchant(input: CreateMerchantInput): Promise<Merchant> {
  return apiRequest<Merchant>("/merchants", { method: "POST", body: input });
}

export function updateMerchant(
  id: string,
  input: UpdateMerchantInput,
): Promise<Merchant> {
  return apiRequest<Merchant>(`/merchants/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: input,
  });
}

export function updateMerchantStatus(
  id: string,
  status: MerchantStatus,
): Promise<Merchant> {
  return apiRequest<Merchant>(`/merchants/${encodeURIComponent(id)}/status`, {
    method: "PATCH",
    body: { status },
  });
}
