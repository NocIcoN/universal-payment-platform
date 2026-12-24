import type { CSSProperties } from "react";

export function Skeleton({ width, height }: { width?: number | string; height?: number | string }) {
  const style: CSSProperties = { width, height };
  return <span className="skeleton" style={style} aria-hidden="true" />;
}
