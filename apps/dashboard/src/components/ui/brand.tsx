export function Brand({ subtitle }: { subtitle?: string }) {
  return (
    <div className="brand">
      <span className="brand__mark" aria-hidden="true" />
      <span className="brand__text">
        <span className="brand__name">UPP</span>
        {subtitle ? <span className="brand__sub">{subtitle}</span> : null}
      </span>
    </div>
  );
}
