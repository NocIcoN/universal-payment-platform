import type { Metadata } from "next";
import { Suspense } from "react";
import { PaymentsList } from "@/features/payments/payments-list";

export const metadata: Metadata = { title: "Transactions" };

export default function Page() {
  return (
    <Suspense>
      <PaymentsList />
    </Suspense>
  );
}
