import { ArrowLeftRight, Building2, LayoutDashboard, Store, type LucideIcon } from "lucide-react";
import type { Role } from "@/lib/api/types";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

/**
 * Navigation only lists destinations that exist and are meaningful today.
 * Entries for capabilities the API does not offer (API keys, provider
 * configuration, platform transactions) are intentionally absent.
 */
export function navigationFor(role: Role): { heading: string; items: NavItem[] } {
  if (role === "SUPER_ADMIN") {
    return {
      heading: "Platform",
      items: [
        { href: "/admin/overview", label: "Overview", icon: LayoutDashboard },
        { href: "/admin/merchants", label: "Merchants", icon: Store },
      ],
    };
  }

  return {
    heading: "Workspace",
    items: [
      { href: "/merchant/overview", label: "Overview", icon: LayoutDashboard },
      { href: "/merchant/transactions", label: "Transactions", icon: ArrowLeftRight },
      { href: "/merchant/settings/profile", label: "Business profile", icon: Building2 },
    ],
  };
}

export function roleLabel(role: Role): string {
  return role === "SUPER_ADMIN" ? "Platform administrator" : "Merchant user";
}
