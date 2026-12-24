import { describe, expect, it } from "vitest";
import { canViewPath, homePathForRole, requiredRoleForPath, sanitizeNextPath } from "@/lib/auth/access";

describe("role routing", () => {
  it("sends each role to its own home", () => {
    expect(homePathForRole("SUPER_ADMIN")).toBe("/admin/overview");
    expect(homePathForRole("MERCHANT")).toBe("/merchant/overview");
  });

  it("keeps each area to its role, including unknown sub-paths", () => {
    expect(canViewPath("SUPER_ADMIN", "/admin/merchants/abc")).toBe(true);
    expect(canViewPath("MERCHANT", "/admin/merchants")).toBe(false);
    expect(canViewPath("MERCHANT", "/admin")).toBe(false);
    expect(canViewPath("SUPER_ADMIN", "/merchant/overview")).toBe(false);
    expect(canViewPath("SUPER_ADMIN", "/merchant/anything/else")).toBe(false);
    expect(requiredRoleForPath("/administrator")).toBeNull();
  });
});

describe("sanitizeNextPath", () => {
  it("accepts same-origin relative paths", () => {
    expect(sanitizeNextPath("/admin/merchants?q=a&page=2")).toBe("/admin/merchants?q=a&page=2");
  });

  it.each([
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "javascript:alert(1)",
    "admin/merchants",
    "/login",
    "/login?next=/x",
    "/ok\nHeader: x",
    "",
    null,
    undefined,
  ])("rejects %j", (value) => {
    expect(sanitizeNextPath(value as string | null | undefined)).toBeNull();
  });
});
