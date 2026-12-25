"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { EmptyState, ErrorState } from "@/components/ui/feedback";
import { Input, Select } from "@/components/ui/field";
import { LinkButton } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusPill } from "@/components/ui/status-pill";
import { listMerchants } from "@/lib/api/merchants";
import { MERCHANT_STATUSES, type MerchantStatus } from "@/lib/api/types";
import { formatDate, displayValue } from "@/lib/format";
import { useAsyncData } from "@/lib/hooks/use-async-data";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { isMerchantStatus } from "@/lib/merchant-status";

const PAGE_SIZE = 20;

function parsePage(value: string | null): number {
  const page = Number(value);
  return Number.isInteger(page) && page >= 1 ? page : 1;
}

export function MerchantsList() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const query = params.get("q") ?? "";
  const statusParam = params.get("status") ?? "";
  const status: MerchantStatus | undefined = isMerchantStatus(statusParam) ? statusParam : undefined;
  const page = parsePage(params.get("page"));

  const [searchInput, setSearchInput] = useState(query);
  const debouncedSearch = useDebouncedValue(searchInput.trim(), 300);
  const paramsRef = useRef(params);
  paramsRef.current = params;

  function navigate(changes: Record<string, string | undefined>, mode: "push" | "replace") {
    const next = new URLSearchParams(paramsRef.current.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    const serialized = next.toString();
    const url = serialized ? `${pathname}?${serialized}` : pathname;
    if (mode === "push") router.push(url);
    else router.replace(url);
  }

  // Search lives in the URL so the view can be bookmarked and survives reload.
  useEffect(() => {
    if (debouncedSearch !== (paramsRef.current.get("q") ?? "")) {
      navigate({ q: debouncedSearch || undefined, page: undefined }, "replace");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  const result = useAsyncData(
    (signal) => listMerchants({ page, limit: PAGE_SIZE, search: query || undefined, status }, signal),
    [page, query, status],
  );

  const filtered = Boolean(query || status);

  return (
    <>
      <PageHeader
        title="Merchants"
        description="Create and manage the merchants on the platform. New merchants stay pending until you activate them."
        actions={
          <LinkButton href="/admin/merchants/new" variant="primary">
            New merchant
          </LinkButton>
        }
      />

      <div className="toolbar">
        <div className="toolbar__search">
          <Search size={16} aria-hidden="true" />
          <Input
            type="search"
            aria-label="Search merchants"
            placeholder="Search name, slug, or email"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            maxLength={100}
          />
        </div>
        <div className="toolbar__status">
          <Select
            aria-label="Filter by status"
            value={status ?? ""}
            onChange={(event) => navigate({ status: event.target.value || undefined, page: undefined }, "push")}
          >
            <option value="">All statuses</option>
            {MERCHANT_STATUSES.map((value) => (
              <option key={value} value={value}>
                {value.charAt(0) + value.slice(1).toLowerCase()}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {result.status === "error" ? (
        <div className="table-wrap">
          <ErrorState error={result.error} onRetry={result.reload} title="Could not load merchants" />
        </div>
      ) : (
        <>
          <div className="table-wrap" data-fetching={result.status === "success" && result.isFetching}>
            <table className="table">
              <caption className="sr-only">Merchants</caption>
              <thead>
                <tr>
                  <th scope="col">Merchant</th>
                  <th scope="col">Contact</th>
                  <th scope="col">Status</th>
                  <th scope="col">Created</th>
                </tr>
              </thead>
              <tbody>
                {result.status === "loading"
                  ? Array.from({ length: 5 }, (_, index) => (
                      <tr key={index}>
                        <td>
                          <Skeleton width="60%" />
                        </td>
                        <td>
                          <Skeleton width="70%" />
                        </td>
                        <td>
                          <Skeleton width="4.5rem" />
                        </td>
                        <td>
                          <Skeleton width="5.5rem" />
                        </td>
                      </tr>
                    ))
                  : result.data.data.map((merchant) => (
                      <tr key={merchant.id}>
                        <td>
                          <div className="cell-primary">
                            <Link href={`/admin/merchants/${merchant.id}`}>{merchant.name}</Link>
                          </div>
                          <div className="cell-secondary mono">{merchant.slug}</div>
                        </td>
                        <td>{displayValue(merchant.contactEmail)}</td>
                        <td>
                          <StatusPill status={merchant.status} />
                        </td>
                        <td className="num">{formatDate(merchant.createdAt)}</td>
                      </tr>
                    ))}
              </tbody>
            </table>

            {result.status === "success" && result.data.data.length === 0 ? (
              result.data.pagination.total > 0 ? (
                <EmptyState
                  title="No merchants on this page"
                  action={
                    <LinkButton href={pathname} size="sm">
                      Back to first page
                    </LinkButton>
                  }
                >
                  The list is shorter than the page you asked for.
                </EmptyState>
              ) : filtered ? (
                <EmptyState title="No merchants match these filters">
                  Try a different search or clear the status filter.
                </EmptyState>
              ) : (
                <EmptyState
                  title="No merchants yet"
                  action={
                    <LinkButton href="/admin/merchants/new" variant="primary" size="sm">
                      Create the first merchant
                    </LinkButton>
                  }
                >
                  Merchants you create appear here.
                </EmptyState>
              )
            ) : null}
          </div>

          {result.status === "success" ? (
            <Pagination
              pagination={result.data.pagination}
              noun="merchants"
              disabled={result.isFetching}
              onPageChange={(next) => navigate({ page: next > 1 ? String(next) : undefined }, "push")}
            />
          ) : null}
        </>
      )}
    </>
  );
}
