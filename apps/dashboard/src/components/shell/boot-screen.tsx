export function BootScreen({ label = "Loading" }: { label?: string }) {
  return (
    <div className="boot" role="status" aria-live="polite">
      <div className="boot__inner">
        <span className="boot__bar" aria-hidden="true" />
        <span>{label}…</span>
      </div>
    </div>
  );
}
