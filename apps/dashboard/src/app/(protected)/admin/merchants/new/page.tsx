import type { Metadata } from "next";
import { MerchantCreate } from "@/features/merchants/merchant-create";

export const metadata: Metadata = { title: "New merchant" };

export default function Page() {
  return <MerchantCreate />;
}
