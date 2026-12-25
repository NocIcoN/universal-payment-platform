import type { Metadata } from "next";
import { MerchantProfile } from "@/features/merchants/merchant-workspace";

export const metadata: Metadata = { title: "Business profile" };

export default function Page() {
  return <MerchantProfile />;
}
