"use client";

import { Button } from "@/components/ui/button";

/** Last-resort boundary. Never renders error details, which may be internal. */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="fullpage">
      <div className="fullpage__inner">
        <p className="fullpage__code">Error</p>
        <h1 className="fullpage__title">Something went wrong</h1>
        <p className="fullpage__body">The page hit an unexpected error. Your data has not been changed by this screen.</p>
        <div className="fullpage__actions">
          <Button variant="primary" onClick={reset}>
            Try again
          </Button>
        </div>
      </div>
    </div>
  );
}
