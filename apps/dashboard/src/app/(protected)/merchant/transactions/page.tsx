import type { Metadata } from "next";
import { MerchantTransactions } from "@/features/merchants/merchant-workspace";

export const metadata: Metadata = { title: "Transactions" };

export default function Page() {
  return <MerchantTransactions />;
}
