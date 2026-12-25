import type { Metadata } from "next";
import { MerchantOverview } from "@/features/merchants/merchant-workspace";

export const metadata: Metadata = { title: "Overview" };

export default function Page() {
  return <MerchantOverview />;
}
