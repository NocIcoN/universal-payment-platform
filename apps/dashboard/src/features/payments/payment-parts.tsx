import Link from "next/link";
import { formatDateTime } from "@/lib/format";
import { formatAmount, presentPaymentStatus } from "@/lib/payments";
import type { Payment } from "@/lib/api/types";

export function PaymentStatusPill({ status }: { status: string }) {
  const { label, tone } = presentPaymentStatus(status);
  return (
    <span className={`pill pill--${tone}`}>
      <span className="pill__dot" aria-hidden="true" />
      {label}
    </span>
  );
}

export function PaymentTable({ payments, caption }: { payments: Payment[]; caption: string }) {
  return (
    <table className="table table--stack">
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr>
          <th scope="col">Order</th>
          <th scope="col" className="align-right">Amount</th>
          <th scope="col">Status</th>
          <th scope="col">Created</th>
        </tr>
      </thead>
      <tbody>
        {payments.map((payment) => (
          <tr key={payment.id}>
            <td className="cell-primary">
              <Link href={`/merchant/transactions/${encodeURIComponent(payment.id)}`}>{payment.orderReference}</Link>
            </td>
            <td className="align-right num" data-label="Amount">{formatAmount(payment.amount, payment.currency)}</td>
            <td data-label="Status"><PaymentStatusPill status={payment.status} /></td>
            <td className="num" data-label="Created">{formatDateTime(payment.createdAt)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
