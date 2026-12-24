"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { AppShell } from "@/components/shell/app-shell";
import { BootScreen } from "@/components/shell/boot-screen";
import { ErrorState } from "@/components/ui/feedback";
import { canViewPath } from "@/lib/auth/access";
import { useSession } from "@/lib/session/session-provider";
import { AccessDenied } from "@/features/shared/access-denied";

/**
 * Gate for every signed-in page. Nothing role-specific renders until the
 * session has been validated against the API, so one role never flashes the
 * other's pages. This is a UX layer: the API authorises every request itself.
 */
export default function ProtectedLayout({ children }: { children: ReactNode }) {
  const { state, retry } = useSession();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (state.status !== "unauthenticated") return;

    const next = state.reason === "expired" ? `?next=${encodeURIComponent(pathname)}` : "";
    router.replace(`/login${next}`);
  }, [state, pathname, router]);

  if (state.status === "error") {
    return (
      <div className="fullpage">
        <ErrorState error={state.error} onRetry={retry} title="Could not check your session" />
      </div>
    );
  }

  if (state.status !== "authenticated") {
    return <BootScreen label={state.status === "loading" ? "Checking your session" : "Redirecting to sign in"} />;
  }

  if (!canViewPath(state.user.role, pathname)) {
    return <AccessDenied role={state.user.role} />;
  }

  return <AppShell user={state.user}>{children}</AppShell>;
}
