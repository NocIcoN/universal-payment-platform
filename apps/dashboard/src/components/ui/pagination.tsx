import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Pagination as PaginationData } from "@/lib/api/types";
import { Button } from "./button";

export function Pagination({
  pagination,
  onPageChange,
  disabled,
  noun,
}: {
  pagination: PaginationData;
  onPageChange: (page: number) => void;
  disabled?: boolean;
  noun: string;
}) {
  const { page, limit, total, totalPages } = pagination;
  if (total === 0) return null;

  const first = (page - 1) * limit + 1;
  const last = Math.min(page * limit, total);

  return (
    <nav className="pagination" aria-label={`${noun} pagination`}>
      <p className="pagination__summary">
        <span className="num">
          {first}–{last}
        </span>{" "}
        of <span className="num">{total}</span> {noun}
      </p>
      <div className="pagination__controls">
        <Button size="sm" onClick={() => onPageChange(page - 1)} disabled={disabled || page <= 1} aria-label="Previous page">
          <ChevronLeft size={14} aria-hidden="true" />
          Previous
        </Button>
        <span className="pagination__page num">
          Page {page} of {Math.max(totalPages, 1)}
        </span>
        <Button size="sm" onClick={() => onPageChange(page + 1)} disabled={disabled || page >= totalPages} aria-label="Next page">
          Next
          <ChevronRight size={14} aria-hidden="true" />
        </Button>
      </div>
    </nav>
  );
}
