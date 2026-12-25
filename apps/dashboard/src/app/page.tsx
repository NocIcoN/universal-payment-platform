"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { BootScreen } from "@/components/shell/boot-screen";
import { ErrorState } from "@/components/ui/feedback";
import { homePathForRole } from "@/lib/auth/access";
import { useSession } from "@/lib/session/session-provider";

/** Entry point: sends each visitor to the right place once the session is known. */
export default function Entry() {
  const { state, retry } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (state.status === "authenticated") router.replace(homePathForRole(state.user.role));
    if (state.status === "unauthenticated") router.replace("/login");
  }, [state, router]);

  if (state.status === "error") {
    return (
      <div className="fullpage">
        <ErrorState error={state.error} onRetry={retry} title="Could not check your session" />
      </div>
    );
  }

  return <BootScreen />;
}
