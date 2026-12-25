import { MERCHANT_STATUSES, type MerchantStatus } from "@/lib/api/types";

export type StatusTone = "success" | "warning" | "danger" | "neutral";

export interface StatusPresentation {
  label: string;
  tone: StatusTone;
}

/**
 * Single mapping from the backend enum to what the user sees. A status this
 * build does not know renders as neutral "Unknown" and is never treated as
 * active.
 */
export function presentMerchantStatus(status: string): StatusPresentation {
  switch (status) {
    case "ACTIVE":
      return { label: "Active", tone: "success" };
    case "PENDING":
      return { label: "Pending", tone: "warning" };
    case "SUSPENDED":
      return { label: "Suspended", tone: "danger" };
    default:
      return { label: "Unknown", tone: "neutral" };
  }
}

export function isMerchantStatus(value: string): value is MerchantStatus {
  return (MERCHANT_STATUSES as readonly string[]).includes(value);
}

export interface StatusAction {
  target: MerchantStatus;
  label: string;
  tone: "primary" | "danger";
  title: string;
  consequence: string;
}

/** The status changes offered from each state, with their operational impact. */
export function statusActionsFor(status: string): StatusAction[] {
  switch (status) {
    case "PENDING":
      return [
        {
          target: "ACTIVE",
          label: "Activate",
          tone: "primary",
          title: "Activate this merchant?",
          consequence:
            "Users of this merchant will be able to sign in and use the merchant workspace.",
        },
      ];
    case "ACTIVE":
      return [
        {
          target: "SUSPENDED",
          label: "Suspend",
          tone: "danger",
          title: "Suspend this merchant?",
          consequence:
            "Users of this merchant lose access immediately: current sessions stop working and new sign-ins are refused until the merchant is reactivated.",
        },
      ];
    case "SUSPENDED":
      return [
        {
          target: "ACTIVE",
          label: "Reactivate",
          tone: "primary",
          title: "Reactivate this merchant?",
          consequence:
            "Users of this merchant will be able to sign in again and use the merchant workspace.",
        },
      ];
    default:
      return [];
  }
}
