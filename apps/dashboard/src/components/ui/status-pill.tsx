import { presentMerchantStatus } from "@/lib/merchant-status";
import { cx } from "./cx";

/** Status is shown as a dot plus a text label, never by colour alone. */
export function StatusPill({ status }: { status: string }) {
  const { label, tone } = presentMerchantStatus(status);

  return (
    <span className={cx("pill", `pill--${tone}`)}>
      <span className="pill__dot" aria-hidden="true" />
      {label}
    </span>
  );
}
