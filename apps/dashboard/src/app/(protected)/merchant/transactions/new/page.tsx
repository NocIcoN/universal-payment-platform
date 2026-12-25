import type { Metadata } from "next";
import { CreatePayment } from "@/features/payments/create-payment";

export const metadata: Metadata = { title: "Create Payment" };

export default function Page() {
  return <CreatePayment />;
}
