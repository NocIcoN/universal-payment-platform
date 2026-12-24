import { LinkButton } from "@/components/ui/button";
import { homePathForRole } from "@/lib/auth/access";
import type { Role } from "@/lib/api/types";

export function AccessDenied({ role }: { role?: Role }) {
  return (
    <div className="fullpage">
      <div className="fullpage__inner">
        <p className="fullpage__code">403</p>
        <h1 className="fullpage__title">You do not have access to this page</h1>
        <p className="fullpage__body">
          This area is for a different type of account. If you think this is a mistake, contact the platform
          administrator.
        </p>
        <div className="fullpage__actions">
          <LinkButton href={role ? homePathForRole(role) : "/login"} variant="primary">
            {role ? "Go to your workspace" : "Go to sign in"}
          </LinkButton>
        </div>
      </div>
    </div>
  );
}
