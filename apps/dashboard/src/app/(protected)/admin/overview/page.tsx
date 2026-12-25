import type { Metadata } from "next";
import { AdminOverview } from "@/features/merchants/admin-overview";

export const metadata: Metadata = { title: "Overview" };

export default function Page() {
  return <AdminOverview />;
}
