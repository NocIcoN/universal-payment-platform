import type { Metadata } from "next";
import { Suspense } from "react";
import { MerchantsList } from "@/features/merchants/merchants-list";

export const metadata: Metadata = { title: "Merchants" };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <MerchantsList />
    </Suspense>
  );
}
