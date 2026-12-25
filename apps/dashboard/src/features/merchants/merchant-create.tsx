"use client";

import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/ui/page-header";
import { useToast } from "@/components/ui/toast";
import { createMerchant, type CreateMerchantInput } from "@/lib/api/merchants";
import { MerchantForm } from "./merchant-form";
import { EMPTY_MERCHANT_VALUES } from "./merchant-form-logic";

export function MerchantCreate() {
  const router = useRouter();
  const { notify } = useToast();

  return (
    <>
      <PageHeader
        title="New merchant"
        description="Creates the merchant record. It starts as pending and cannot be used until you activate it."
        breadcrumbs={[{ label: "Merchants", href: "/admin/merchants" }, { label: "New merchant" }]}
      />
      <div style={{ maxWidth: "40rem" }}>
        <MerchantForm
          mode="create"
          initialValues={EMPTY_MERCHANT_VALUES}
          submitLabel="Create merchant"
          onCancel={() => router.push("/admin/merchants")}
          onSubmit={async (payload) => {
            const merchant = await createMerchant(payload as unknown as CreateMerchantInput);
            // Only reached once the API has confirmed the merchant exists.
            notify(`${merchant.name} was created as a pending merchant.`);
            router.push(`/admin/merchants/${merchant.id}`);
          }}
        />
      </div>
    </>
  );
}
