"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Button, LinkButton } from "@/components/ui/button";
import { EmptyState, ErrorState } from "@/components/ui/feedback";
import { Select } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { listPayments } from "@/lib/api/payments";
import { PAYMENT_STATUSES } from "@/lib/api/types";
import { timeZoneLabel } from "@/lib/format";
import { useAsyncData } from "@/lib/hooks/use-async-data";
import { isPaymentStatus, presentPaymentStatus } from "@/lib/payments";
import { PaymentTable } from "./payment-parts";

export function PaymentsList() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const rawStatus = params.get("status") ?? "";
  const status = isPaymentStatus(rawStatus) ? rawStatus : undefined;
  const rawPage = Number(params.get("page"));
  const page = Number.isSafeInteger(rawPage) && rawPage >= 1 ? rawPage : 1;

  const result = useAsyncData(
    (signal) => listPayments({ page, limit: 20, status }, signal),
    [page, status],
  );

  function go(nextPage: number, nextStatus: string | undefined) {
    const query = new URLSearchParams();
    if (nextStatus) query.set("status", nextStatus);
    if (nextPage > 1) query.set("page", String(nextPage));
    router.push(query.size ? `${pathname}?${query}` : pathname);
  }

  return (
    <>
      <PageHeader
        title="Transactions"
        description={`Payments recorded for your business. Times are ${timeZoneLabel()}.`}
        actions={
          <>
            <LinkButton href="/merchant/transactions/new" variant="primary">
              Create Payment
            </LinkButton>
            <Button onClick={result.reload} disabled={result.isFetching}>
              Refresh
            </Button>
          </>
        }
      />
      <div className="toolbar">
        <div className="toolbar__status">
          <Select
            aria-label="Filter by status"
            value={status ?? ""}
            onChange={(event) => go(1, event.target.value || undefined)}
          >
            <option value="">All statuses</option>
            {PAYMENT_STATUSES.map((value) => (
              <option key={value} value={value}>
                {presentPaymentStatus(value).label}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {result.status === "error" ? (
        <ErrorState
          error={result.error}
          onRetry={result.reload}
          title="Could not load transactions"
        />
      ) : result.status === "loading" ? (
        <Skeleton height="12rem" />
      ) : (
        <>
          <div className="table-wrap" data-fetching={result.isFetching}>
            {result.data.data.length > 0 ? (
              <PaymentTable payments={result.data.data} caption="Payments" />
            ) : result.data.pagination.total > 0 ? (
              <EmptyState
                title="No payments on this page"
                action={
                  <LinkButton href={pathname} size="sm">
                    Back to first page
                  </LinkButton>
                }
              />
            ) : (
              <EmptyState
                title={
                  status ? "No payments with this status" : "No payments yet"
                }
              >
                {status
                  ? "Choose another status to see more."
                  : "Payments recorded for your business appear here."}
              </EmptyState>
            )}
          </div>
          <Pagination
            pagination={result.data.pagination}
            noun="payments"
            disabled={result.isFetching}
            onPageChange={(next) => go(next, status)}
          />
        </>
      )}
    </>
  );
}
