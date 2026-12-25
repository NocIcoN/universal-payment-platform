import type { Role } from "@/lib/api/types";

export const ADMIN_HOME = "/admin/overview";
export const MERCHANT_HOME = "/merchant/overview";

export function homePathForRole(role: Role): string {
  return role === "SUPER_ADMIN" ? ADMIN_HOME : MERCHANT_HOME;
}

/** Which role owns an area of the app. Anything else is not role-gated here. */
export function requiredRoleForPath(pathname: string): Role | null {
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return "SUPER_ADMIN";
  if (pathname === "/merchant" || pathname.startsWith("/merchant/")) return "MERCHANT";
  return null;
}

/**
 * Presentation-level check only. The API enforces authorisation on every
 * request; this exists so the UI does not flash or link to areas the user
 * cannot use. Unknown routes owned by a role fail closed for other roles.
 */
export function canViewPath(role: Role, pathname: string): boolean {
  const required = requiredRoleForPath(pathname);
  return required === null || required === role;
}

/**
 * Accepts only same-origin relative paths for post-login redirects, so a
 * crafted ?next= value cannot send the user to another site.
 */
export function sanitizeNextPath(value: string | null | undefined): string | null {
  if (!value) return null;
  if (!value.startsWith("/")) return null;
  if (value.startsWith("//") || value.startsWith("/\\")) return null;
  if (/[\u0000-\u001f\\]/.test(value)) return null;
  if (value.startsWith("/login")) return null;
  return value;
}
