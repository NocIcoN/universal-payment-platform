"use client";

import Link from "next/link";
import { Alert, UnavailableNotice } from "@/components/ui/feedback";
import { PageHeader } from "@/components/ui/page-header";
import { StatusPill } from "@/components/ui/status-pill";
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

      <section className="section" aria-labelledby="activity-heading">
        <div className="section__head">
          <h2 id="activity-heading" className="section__title">
            Payment activity
          </h2>
        </div>
        <UnavailableNotice title="Payment activity is not available yet">
          Payment counts, volume, and recent transactions appear here once payment processing is enabled for your
          account. Nothing is estimated or sampled in the meantime.
        </UnavailableNotice>
      </section>
    </>
  );
}

export function MerchantTransactions() {
  const user = useMerchantProfile();
  if (!user?.merchant) return null;

  return (
    <>
      <PageHeader title="Transactions" description="Payments made to your business, with their current status." />
      <UnavailableNotice title="Transactions are not available yet">
        Payment processing is not enabled for this account, so there are no transactions to list. When it is, each
        payment will show its amount, status, and provider reference as reported by the platform.
      </UnavailableNotice>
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
