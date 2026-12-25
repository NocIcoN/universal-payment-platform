import { LinkButton } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="fullpage">
      <div className="fullpage__inner">
        <p className="fullpage__code">404</p>
        <h1 className="fullpage__title">Page not found</h1>
        <p className="fullpage__body">The address may be mistyped, or the page may have moved.</p>
        <div className="fullpage__actions">
          <LinkButton href="/" variant="primary">
            Back to start
          </LinkButton>
        </div>
      </div>
    </div>
  );
}
