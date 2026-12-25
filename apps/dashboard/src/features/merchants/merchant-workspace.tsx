"use client";

import Link from "next/link";
import { Alert } from "@/components/ui/feedback";
import { PageHeader } from "@/components/ui/page-header";
import { StatusPill } from "@/components/ui/status-pill";
import { PaymentActivity } from "@/features/payments/payment-activity";
import { useSession } from "@/lib/session/session-provider";

function useMerchantProfile() {
  const { state } = useSession();
  return state.status === "authenticated" && state.user.merchant ? state.user : null;
}

export function MerchantOverview() {
  const user = useMerchantProfile();
  if (!user?.merchant) return null;

  return (
    <>
      <PageHeader
        title={user.merchant.name}
        badge={<StatusPill status={user.merchant.status} />}
        description="Your merchant workspace on the Universal Payment Platform."
      />

      <section aria-labelledby="account-heading">
        <div className="section__head" style={{ marginTop: 0 }}>
          <h2 id="account-heading" className="section__title">
            Account
          </h2>
          <Link href="/merchant/settings/profile" className="section__aside">
            Business profile
          </Link>
        </div>
        <dl className="defs">
          <dt>Merchant</dt>
          <dd>{user.merchant.name}</dd>
          <dt>Merchant slug</dt>
          <dd className="mono">{user.merchant.slug}</dd>
          <dt>Signed in as</dt>
          <dd>{user.email}</dd>
        </dl>
      </section>

      <PaymentActivity />
    </>
  );
}

export function MerchantProfile() {
  const user = useMerchantProfile();
  if (!user?.merchant) return null;

  return (
    <>
      <PageHeader title="Business profile" description="How your merchant account is identified on the platform." />

      <dl className="defs" style={{ maxWidth: "40rem" }}>
        <dt>Merchant</dt>
        <dd>{user.merchant.name}</dd>
        <dt>Merchant slug</dt>
        <dd className="mono">{user.merchant.slug}</dd>
        <dt>Account status</dt>
        <dd>
          <StatusPill status={user.merchant.status} />
        </dd>
        <dt>Your sign-in</dt>
        <dd>{user.email}</dd>
      </dl>

      <div style={{ marginTop: "var(--space-5)", maxWidth: "40rem" }}>
        <Alert tone="info">
          To change your business details, ask a platform administrator. Merchant accounts cannot edit their own
          profile.
        </Alert>
      </div>
    </>
  );
}
