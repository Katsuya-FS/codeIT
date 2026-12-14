import { useEffect, useState, type ReactNode } from "react";
import { Skeleton } from "../Feedback";

// Keep only the lightweight placeholder mounted during the exit animation.
export function ResourceState({ loading, label, rows = 3, children }: {
  loading: boolean; label: string; rows?: number; children: ReactNode;
}) {
  const [placeholder, setPlaceholder] = useState(loading);
  useEffect(() => {
    if (loading) { setPlaceholder(true); return; }
    if (!placeholder) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPlaceholder(false);
      return;
    }
    const timer = window.setTimeout(() => setPlaceholder(false), 220);
    return () => window.clearTimeout(timer);
  }, [loading, placeholder]);
  return <div className="resource-state" aria-busy={loading}>
    {(loading || placeholder) && <div className="resource-placeholder" aria-hidden={!loading}>
      <Skeleton label={label} rows={rows} />
    </div>}
    {!loading && <div className="resource-content">{children}</div>}
  </div>;
}
