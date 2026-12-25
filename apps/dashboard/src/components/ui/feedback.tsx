"use client";

import { AlertTriangle, CheckCircle2, Info, RefreshCw } from "lucide-react";
import type { ReactNode } from "react";
import { describeError } from "@/lib/api/errors";
import { Button } from "./button";
import { cx } from "./cx";

type Tone = "info" | "success" | "warning" | "danger";

const ICONS = { info: Info, success: CheckCircle2, warning: AlertTriangle, danger: AlertTriangle } as const;

export function Alert({
  tone = "info",
  title,
  children,
  id,
  alertRef,
}: {
  tone?: Tone;
  title?: string;
  children?: ReactNode;
  id?: string;
  alertRef?: React.Ref<HTMLDivElement>;
}) {
  const Icon = ICONS[tone];

  return (
    <div
      ref={alertRef}
      id={id}
      className={cx("alert", `alert--${tone}`)}
      role={tone === "danger" || tone === "warning" ? "alert" : "status"}
      tabIndex={-1}
    >
      <Icon size={16} aria-hidden="true" className="alert__icon" />
      <div>
        {title ? <p className="alert__title">{title}</p> : null}
        {children ? <div className="alert__body">{children}</div> : null}
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="state">
      <p className="state__title">{title}</p>
      {children ? <p className="state__body">{children}</p> : null}
      {action ? <div className="state__action">{action}</div> : null}
    </div>
  );
}

export function ErrorState({
  error,
  onRetry,
  title = "Could not load this page",
}: {
  error: unknown;
  onRetry?: () => void;
  title?: string;
}) {
  return (
    <div className="state state--error" role="alert">
      <p className="state__title">{title}</p>
      <p className="state__body">{describeError(error)}</p>
      {onRetry ? (
        <div className="state__action">
          <Button onClick={onRetry} size="sm">
            <RefreshCw size={14} aria-hidden="true" />
            Try again
          </Button>
        </div>
      ) : null}
    </div>
  );
}

/**
 * For capabilities the API does not offer yet. States the limitation plainly
 * instead of rendering placeholder numbers.
 */
export function UnavailableNotice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="unavailable">
      <p className="unavailable__tag">Not available yet</p>
      <p className="unavailable__title">{title}</p>
      <p className="unavailable__body">{children}</p>
    </div>
  );
}
