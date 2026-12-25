import type { Metadata } from "next";
import { MerchantDetail } from "@/features/merchants/merchant-detail";

export const metadata: Metadata = { title: "Merchant" };

export default async function Page({ params }: { params: Promise<{ merchantId: string }> }) {
  const { merchantId } = await params;
  return <MerchantDetail id={merchantId} />;
}
