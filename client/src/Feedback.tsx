import { type ReactNode } from "react";
import { Inbox } from "lucide-react";

export function Skeleton({ label, rows = 3 }: { label: string; rows?: number }) {
  return <div className="loading-shape" role="status" aria-busy="true"><span className="sr-only">{label}</span>
    {Array.from({ length: rows }, (_, i) => <i aria-hidden="true" key={i} />)}
  </div>;
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <div className="empty-feedback" role="status"><Inbox size={21} aria-hidden="true" /><span>{children}</span></div>;
}

export function Checkpoints({ steps, label }: { steps: boolean[]; label: string }) {
  if (!steps.length) return null;
  return <div className="checkpoints">
    <small>{steps.filter(Boolean).length} of {steps.length} {label}</small>
    <div aria-hidden="true">{steps.map((done, index) => <i key={index} data-done={done} />)}</div>
  </div>;
}
