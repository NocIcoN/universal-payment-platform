"use client";

import { Copy } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Alert, ErrorState } from "@/components/ui/feedback";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusPill } from "@/components/ui/status-pill";
import { useToast } from "@/components/ui/toast";
import { describeError } from "@/lib/api/errors";
import { getMerchant, updateMerchant, updateMerchantStatus, type UpdateMerchantInput } from "@/lib/api/merchants";
import type { Merchant } from "@/lib/api/types";
import { displayValue, formatDateTime, timeZoneLabel } from "@/lib/format";
import { useAsyncData } from "@/lib/hooks/use-async-data";
import { statusActionsFor, type StatusAction } from "@/lib/merchant-status";
import { MerchantForm } from "./merchant-form";
import type { MerchantFormValues } from "./merchant-form-logic";

function toFormValues(merchant: Merchant): MerchantFormValues {
  return {
    name: merchant.name,
    slug: merchant.slug,
    legalName: merchant.legalName ?? "",
    contactEmail: merchant.contactEmail ?? "",
    phone: merchant.phone ?? "",
    website: merchant.website ?? "",
  };
}

export function MerchantDetail({ id }: { id: string }) {
  const result = useAsyncData((signal) => getMerchant(id, signal), [id]);
  const { notify } = useToast();

  const [pendingAction, setPendingAction] = useState<StatusAction | null>(null);
  const [statusLoading, setStatusLoading] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  if (result.status === "loading") {
    return (
      <>
        <PageHeader title="Merchant" breadcrumbs={[{ label: "Merchants", href: "/admin/merchants" }, { label: "Loading" }]} />
        <div className="split" aria-busy="true">
          <div className="form-grid">
            <Skeleton height="2.5rem" />
            <Skeleton height="2.5rem" />
            <Skeleton height="2.5rem" />
          </div>
          <Skeleton height="10rem" />
        </div>
      </>
    );
  }

  if (result.status === "error") {
    return (
      <>
        <PageHeader title="Merchant" breadcrumbs={[{ label: "Merchants", href: "/admin/merchants" }, { label: "Not loaded" }]} />
        <ErrorState error={result.error} onRetry={result.reload} title="Could not load this merchant" />
      </>
    );
  }

  const merchant = result.data;
  const actions = statusActionsFor(merchant.status);

  async function confirmStatusChange() {
    if (!pendingAction) return;
    setStatusLoading(true);
    setStatusError(null);

    try {
      await updateMerchantStatus(merchant.id, pendingAction.target);
      // The toast and refetch happen only after the API confirmed the change.
      notify(
        pendingAction.target === "SUSPENDED"
          ? `${merchant.name} was suspended.`
          : `${merchant.name} was activated.`,
      );
      setPendingAction(null);
      result.reload();
    } catch (error) {
      setStatusError(describeError(error));
    } finally {
      setStatusLoading(false);
    }
  }

  async function copyId() {
    try {
      await navigator.clipboard.writeText(merchant.id);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <>
      <PageHeader
        title={merchant.name}
        badge={<StatusPill status={merchant.status} />}
        breadcrumbs={[{ label: "Merchants", href: "/admin/merchants" }, { label: merchant.name }]}
        actions={actions.map((action) => (
          <Button
            key={action.target}
            variant={action.tone}
            onClick={() => {
              setStatusError(null);
              setPendingAction(action);
            }}
            disabled={result.isFetching}
          >
            {action.label}
          </Button>
        ))}
      />

      {merchant.status === "PENDING" ? (
        <div style={{ marginBottom: "var(--space-5)" }}>
          <Alert tone="warning" title="Pending activation">
            Users of this merchant cannot sign in yet. Activate the merchant when it is ready for the pilot.
          </Alert>
        </div>
      ) : null}
      {merchant.status === "SUSPENDED" ? (
        <div style={{ marginBottom: "var(--space-5)" }}>
          <Alert tone="danger" title="Suspended">
            Users of this merchant are locked out until it is reactivated.
          </Alert>
        </div>
      ) : null}

      <div className="split">
        <section aria-labelledby="profile-heading">
          <div className="section__head" style={{ marginTop: 0 }}>
            <h2 id="profile-heading" className="section__title">
              Business profile
            </h2>
          </div>
          <MerchantForm
            key={merchant.updatedAt}
            mode="edit"
            initialValues={toFormValues(merchant)}
            submitLabel="Save changes"
            onSubmit={async (payload) => {
              await updateMerchant(merchant.id, payload as UpdateMerchantInput);
              notify("Profile saved.");
              result.reload();
            }}
          />
        </section>

        <aside aria-label="Merchant details">
          <div className="section__head" style={{ marginTop: 0 }}>
            <h2 className="section__title">Record</h2>
          </div>
          <dl className="defs" style={{ gridTemplateColumns: "6.5rem 1fr" }}>
            <dt>ID</dt>
            <dd>
              <span className="mono">{merchant.id}</span>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={copyId}
                aria-label={copied ? "Merchant ID copied" : "Copy merchant ID"}
              >
                <Copy size={14} aria-hidden="true" />
                {copied ? "Copied" : null}
              </button>
            </dd>
            <dt>Slug</dt>
            <dd className="mono">{merchant.slug}</dd>
            <dt>Created</dt>
            <dd className="num">{formatDateTime(merchant.createdAt)}</dd>
            <dt>Updated</dt>
            <dd className="num">{formatDateTime(merchant.updatedAt)}</dd>
            <dt>Time zone</dt>
            <dd>{timeZoneLabel()}</dd>
            <dt>Contact</dt>
            <dd>{displayValue(merchant.contactEmail)}</dd>
          </dl>

          <div style={{ marginTop: "var(--space-5)" }}>
            <Alert tone="info" title="User accounts">
              Merchant user accounts cannot be created from the dashboard yet. The API has no endpoint for it, so a
              merchant has no one who can sign in until accounts are provisioned another way.
            </Alert>
          </div>
        </aside>
      </div>

      <ConfirmDialog
        open={pendingAction !== null}
        title={pendingAction?.title ?? ""}
        description={
          <>
            <strong>{merchant.name}</strong>: {pendingAction?.consequence}
          </>
        }
        confirmLabel={pendingAction?.label ?? "Confirm"}
        tone={pendingAction?.tone ?? "primary"}
        loading={statusLoading}
        error={statusError}
        onConfirm={confirmStatusChange}
        onCancel={() => setPendingAction(null)}
      />
    </>
  );
}
