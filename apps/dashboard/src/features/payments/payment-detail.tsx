"use client";

import { Button, LinkButton } from "@/components/ui/button";
import { Alert, ErrorState } from "@/components/ui/feedback";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { getPayment } from "@/lib/api/payments";
import { formatDateTime, displayValue, timeZoneLabel } from "@/lib/format";
import { useAsyncData } from "@/lib/hooks/use-async-data";
import { formatAmount } from "@/lib/payments";
import { MidtransCheckout } from "./midtrans-checkout";
import { PaymentStatusPill } from "./payment-parts";

export function PaymentDetail({ paymentId }: { paymentId: string }) {
  const result = useAsyncData((signal) => getPayment(paymentId, signal), [paymentId]);
  const back = <LinkButton href="/merchant/transactions">All transactions</LinkButton>;

  if (result.status === "loading") return <Skeleton height="16rem" />;
  if (result.status === "error") {
    return (
      <>
        <ErrorState error={result.error} onRetry={result.reload} title="Could not load this payment" />
        {back}
      </>
    );
  }

  const payment = result.data;
  return (
    <>
      <PageHeader
        title={formatAmount(payment.amount, payment.currency)}
        badge={<PaymentStatusPill status={payment.status} />}
        description={`Order ${payment.orderReference}`}
        actions={<>{back}<Button onClick={result.reload} disabled={result.isFetching}>Refresh</Button></>}
      />
      {payment.status === "UNKNOWN" ? (
        <Alert tone="warning" title="The outcome of this payment is not known">
          Do not treat it as paid. Refresh later or confirm with a platform administrator.
        </Alert>
      ) : null}
      <MidtransCheckout
        key={payment.id}
        paymentId={payment.id}
        status={payment.status}
        onRefresh={result.reload}
      />
      <dl className="defs" style={{ maxWidth: "44rem" }}>
        <dt>Payment ID</dt><dd className="mono">{payment.id}</dd>
        <dt>Order reference</dt><dd className="mono">{payment.orderReference}</dd>
        <dt>Currency</dt><dd>{payment.currency}</dd>
        <dt>Description</dt><dd>{displayValue(payment.description)}</dd>
        <dt>Created</dt><dd>{formatDateTime(payment.createdAt)}</dd>
        <dt>Last updated</dt><dd>{formatDateTime(payment.updatedAt)}</dd>
        <dt>Paid</dt><dd>{formatDateTime(payment.paidAt)}</dd>
        <dt>Expires</dt><dd>{formatDateTime(payment.expiresAt)}</dd>
        <dt>Time zone</dt><dd>{timeZoneLabel()}</dd>
      </dl>
    </>
  );
}
