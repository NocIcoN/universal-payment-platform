"use client";

import Link from "next/link";
import { EmptyState, ErrorState, UnavailableNotice } from "@/components/ui/feedback";
import { LinkButton } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusPill } from "@/components/ui/status-pill";
import { listMerchants } from "@/lib/api/merchants";
import { displayValue, formatDate } from "@/lib/format";
import { useAsyncData } from "@/lib/hooks/use-async-data";

/**
 * Every number here is a count the API returns. Totals are read from each
 * response's pagination metadata, not computed from rows.
 */
async function loadOverview(signal: AbortSignal) {
  const [all, active, pending, suspended, recent] = await Promise.all([
    listMerchants({ limit: 1 }, signal),
    listMerchants({ status: "ACTIVE", limit: 1 }, signal),
    listMerchants({ status: "PENDING", limit: 1 }, signal),
    listMerchants({ status: "SUSPENDED", limit: 1 }, signal),
    listMerchants({ limit: 5 }, signal),
  ]);

  return {
    total: all.pagination.total,
    active: active.pagination.total,
    pending: pending.pagination.total,
    suspended: suspended.pagination.total,
    recent: recent.data,
  };
}

export function AdminOverview() {
  const result = useAsyncData(loadOverview, []);

  return (
    <>
      <PageHeader
        title="Overview"
        description="Merchants on the platform and what needs attention."
        actions={
          <LinkButton href="/admin/merchants/new" variant="primary">
            New merchant
          </LinkButton>
        }
      />

      <section aria-labelledby="merchants-heading">
        <div className="section__head" style={{ marginTop: 0 }}>
          <h2 id="merchants-heading" className="section__title">
            Merchants
          </h2>
          <Link href="/admin/merchants" className="section__aside">
            View all
          </Link>
        </div>

        {result.status === "error" ? (
          <ErrorState error={result.error} onRetry={result.reload} title="Could not load merchant counts" />
        ) : (
          <div className="stats" aria-busy={result.status === "loading"}>
            {(
              [
                ["Total", result.data?.total],
                ["Active", result.data?.active],
                ["Pending", result.data?.pending],
                ["Suspended", result.data?.suspended],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="stat">
                <span className="stat__value">{value === undefined ? <Skeleton width="2.5rem" height="1.6rem" /> : value}</span>
                <span className="stat__label">{label}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="section" aria-labelledby="recent-heading">
        <div className="section__head">
          <h2 id="recent-heading" className="section__title">
            Recently added
          </h2>
        </div>

        {result.status === "error" ? null : result.status === "loading" ? (
          <div className="form-grid">
            <Skeleton height="1.4rem" />
            <Skeleton height="1.4rem" />
            <Skeleton height="1.4rem" />
          </div>
        ) : result.data.recent.length === 0 ? (
          <EmptyState title="No merchants yet">Create a merchant to get started.</EmptyState>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <caption className="sr-only">Most recently created merchants</caption>
              <thead>
                <tr>
                  <th scope="col">Merchant</th>
                  <th scope="col">Contact</th>
                  <th scope="col">Status</th>
                  <th scope="col">Created</th>
                </tr>
              </thead>
              <tbody>
                {result.data.recent.map((merchant) => (
                  <tr key={merchant.id}>
                    <td className="cell-primary">
                      <Link href={`/admin/merchants/${merchant.id}`}>{merchant.name}</Link>
                    </td>
                    <td>{displayValue(merchant.contactEmail)}</td>
                    <td>
                      <StatusPill status={merchant.status} />
                    </td>
                    <td className="num">{formatDate(merchant.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="section" aria-labelledby="payments-heading">
        <div className="section__head">
          <h2 id="payments-heading" className="section__title">
            Payment activity
          </h2>
        </div>
        <UnavailableNotice title="Platform payment metrics are not available">
          The API does not expose payment volume or transaction counts yet, so nothing is shown here rather than
          showing figures that are not real.
        </UnavailableNotice>
      </section>
    </>
  );
}
