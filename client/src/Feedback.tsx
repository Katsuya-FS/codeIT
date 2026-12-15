import { type ReactNode } from "react";
import { Inbox } from "lucide-react";

export type SkeletonLayout = "dashboard" | "overview" | "cards" | "journey" | "reader" | "progress" | "studio" | "table" | "rows";

export function routeLayout(path: string): SkeletonLayout {
  if (path.startsWith("/lessons/") || path.startsWith("/admin/submissions/")) return "reader";
  if (path === "/challenges") return "studio";
  if (path === "/progress") return "progress";
  if (path === "/teaching" || path === "/admin") return "overview";
  if (path.startsWith("/learn/")) return "journey";
  if (["/lessons", "/learning-paths", "/classrooms"].includes(path)) return "cards";
  if (path.startsWith("/admin/") || path.endsWith("leaderboard")) return "table";
  return "dashboard";
}

export function Skeleton({ label, rows = 3, layout = "rows" }: { label: string; rows?: number; layout?: SkeletonLayout }) {
  const blocks = {
    dashboard: ["title", "hero", "hero", "stat", "stat", "stat", "panel", "panel"],
    overview: ["title", "stat", "stat", "stat", "panel", "panel", "line", "line"],
    cards: ["title", "card", "card", "card"],
    journey: ["title", "banner", "line", "line", "line", "line"],
    reader: ["title", "subtitle", "text", "text", "subtitle", "code", "text", "text"],
    progress: ["title", "panel", "panel", "subtitle", "line", "line", "line"],
    studio: ["map", "subtitle", "code", "terminal"],
    table: ["subtitle", ...Array<string>(rows).fill("line")],
    rows: [],
  };
  if (layout !== "rows") return <div className={"page-skeleton skeleton-" + layout} role="status" aria-busy="true">
    <span className="sr-only">{label}</span>
    {blocks[layout].map((block, i) => <i className={"placeholder-" + block} key={i} aria-hidden="true" />)}
  </div>;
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
