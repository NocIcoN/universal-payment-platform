export const ROLES = ["SUPER_ADMIN", "MERCHANT"] as const;
export type Role = (typeof ROLES)[number];

export const MERCHANT_STATUSES = ["PENDING", "ACTIVE", "SUSPENDED"] as const;
export type MerchantStatus = (typeof MERCHANT_STATUSES)[number];

export interface AuthProfile {
  id: string;
  email: string;
  role: Role;
  merchantId: string | null;
  merchant: {
    id: string;
    name: string;
    slug: string;
    status: string;
  } | null;
}

export interface Merchant {
  id: string;
  name: string;
  slug: string;
  legalName: string | null;
  contactEmail: string | null;
  phone: string | null;
  website: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface Paginated<T> {
  data: T[];
  pagination: Pagination;
}

export interface TokenResponse {
  accessToken: string;
  tokenType: "Bearer";
  expiresIn: number;
}

export const PAYMENT_STATUSES = [
  "PENDING",
  "SUCCEEDED",
  "FAILED",
  "EXPIRED",
  "CANCELLED",
  "UNKNOWN",
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

/** Only the fields the dashboard displays. The API also returns internal ones. */
export interface Payment {
  id: string;
  orderReference: string;
  /** Integer minor units as a string; never convert to Number. */
  amount: string;
  currency: string;
  status: string;
  description: string | null;
  expiresAt: string | null;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminSummary {
  merchants: {
    total: number;
    pending: number;
    active: number;
    suspended: number;
  };
}

export interface MerchantSummary {
  payments: { total: number; byStatus: Record<PaymentStatus, number> };
}

export interface CreatePaymentInput {
  orderReference: string;
  amount: string;
  currency: string;
  description?: string;
  metadata?: Record<string, unknown>;
}

export interface CreatePaymentResponse extends Payment {
  replayed: boolean;
}

export interface MidtransCheckoutResponse {
  paymentId: string;
  attemptId: string;
  token: string;
  redirectUrl: string;
}

export interface MidtransReconciliationResponse {
  paymentId: string;
  attemptId: string;
  found: boolean;
  applied: boolean;
  status: PaymentStatus;
}
