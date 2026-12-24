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
