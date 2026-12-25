"use client";

import Link from "next/link";
import { EmptyState, ErrorState } from "@/components/ui/feedback";
import { Skeleton } from "@/components/ui/skeleton";
import { getMerchantSummary, listPayments } from "@/lib/api/payments";
import { PAYMENT_STATUSES } from "@/lib/api/types";
import { useAsyncData } from "@/lib/hooks/use-async-data";
import { presentPaymentStatus } from "@/lib/payments";
import { PaymentTable } from "./payment-parts";

export function PaymentActivity() {
  const summary = useAsyncData(getMerchantSummary, []);
  const recent = useAsyncData((signal) => listPayments({ limit: 5 }, signal), []);

  return (
    <>
      <section className="section" aria-labelledby="counts-heading">
        <div className="section__head">
          <h2 id="counts-heading" className="section__title">Payments by status</h2>
        </div>
        {summary.status === "error" ? (
          <ErrorState error={summary.error} onRetry={summary.reload} title="Could not load payment counts" />
        ) : summary.status === "loading" ? (
          <Skeleton height="4rem" />
        ) : (
          <div className="stats stats--wrap">
            <Link className="stat" href="/merchant/transactions">
              <span className="stat__value">{summary.data.payments.total}</span>
              <span className="stat__label">All payments</span>
            </Link>
            {PAYMENT_STATUSES.map((status) => (
              <Link key={status} className="stat" href={`/merchant/transactions?status=${status}`}>
                <span className="stat__value">{summary.data.payments.byStatus[status]}</span>
                <span className="stat__label">{presentPaymentStatus(status).label}</span>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="section" aria-labelledby="recent-heading">
        <div className="section__head">
          <h2 id="recent-heading" className="section__title">Recent payments</h2>
          <Link href="/merchant/transactions" className="section__aside">View all</Link>
        </div>
        {recent.status === "error" ? (
          <ErrorState error={recent.error} onRetry={recent.reload} title="Could not load recent payments" />
        ) : recent.status === "loading" ? (
          <Skeleton height="8rem" />
        ) : recent.data.data.length === 0 ? (
          <EmptyState title="No payments yet">Payments recorded for your business appear here.</EmptyState>
        ) : (
          <div className="table-wrap">
            <PaymentTable payments={recent.data.data} caption="Five most recent payments" />
          </div>
        )}
      </section>
    </>
  );
}
