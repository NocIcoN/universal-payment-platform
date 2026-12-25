import { UserRole } from "@upp/database";

export interface AuthenticatedUser {
  sub: string;
  role: UserRole;
  merchantId: string | null;
}
