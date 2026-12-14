import { type ReactNode, useState } from "react";
import { ArrowRight, Bell, BookOpen, CheckCircle2, ChevronRight, Code2, type LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { EmptyState } from "../Feedback";
import { ResourceState } from "../components/ResourceState";
import { SwipeRow } from "../SwipeRow";
import type { Progress } from "../learningPath";
import { useDashboard } from "./useDashboard";

export function Panel({ title, to, children }: { title: string; to?: string; children: ReactNode }) {
  return <section className="glass-panel dash-panel"><div className="dash-heading">
    <h2>{title}</h2>{to && <Link to={to} aria-label={"View all " + title}>View all <ArrowRight size={15} /></Link>}
  </div>{children}</section>;
}

export function StatCard({ icon: Icon, label, value, to, children }: {
  icon: LucideIcon; label: string; value: string | number; to: string; children?: ReactNode;
}) {
  return <Link className="glass-panel dash-stat" to={to}>
    <span className="dash-icon"><Icon size={21} /></span>
    <div><span>{label}</span><strong>{value}</strong>{children}</div><ChevronRight size={17} />
  </Link>;
}

export function Retry({ retry, label }: { retry: () => void; label: string }) {
  return <p role="alert" className="dash-retry">Couldn’t load {label}. <button className="text-button" onClick={retry}>Retry</button></p>;
}

export function AttentionList({ full = false }: { full?: boolean }) {
  const { updates, loading, error, retry, user, dismiss } = useDashboard();
  const destination = user.role === "Student" || user.role === "Teacher" ? "/classrooms" : "/admin/accounts";
  return <>
    {error && <Retry label="some updates" retry={retry} />}
    <ResourceState loading={loading && !updates.length} label="Loading updates" rows={2}>
      {!error && !updates.length ? <EmptyState>You're all caught up.
      <Link to={full ? "/dashboard" : destination}>{full ? "Return to dashboard" : destination === "/classrooms" ? "View classrooms" : "Manage accounts"}</Link></EmptyState> :
      (full ? updates : updates.slice(0, 3)).map(item =>
        <SwipeRow key={item.id} to={item.to} name={item.title} onDismiss={item.dismissible ? () => dismiss(item.id) : undefined}>
          <div className="dash-row">
            <Link to={item.to}><Bell size={17} /><span>{item.title}<small>{item.detail}</small></span><ChevronRight size={16} /></Link>
            {item.dismissible && <button className="text-button" onClick={() => dismiss(item.id)}>Dismiss</button>}
          </div>
        </SwipeRow>)}
    </ResourceState>
  </>;
}

export function History({ data, full = false }: { data: Progress; full?: boolean }) {
  const [limit, setLimit] = useState(25);
  const entries = [
    ...data.completedLessons.map(row => ({ id: row.lessonId, title: row.lessonTitle, date: row.completedAt, icon: BookOpen, label: "Lesson" })),
    ...(data.completedChallenges ?? []).map(row => ({ id: row.id, title: row.title, date: row.completedAt, icon: Code2, label: "Challenge" })),
  ].sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  return entries.length ? <>{entries.slice(0, full ? limit : 3).map(({ id, title, date, icon: Icon, label }) =>
    <div className="dash-row" key={label + id + date}><Icon size={18} /><span>{title}<small>{label} · {new Date(date).toLocaleDateString()}</small></span><CheckCircle2 size={17} /></div>)}
    {full && limit < entries.length && <button className="text-button" onClick={() => setLimit(value => value + 25)}>Show earlier completions</button>}</>
    : <EmptyState>Your first completion will appear here. <Link to="/learning-paths">Choose a language</Link></EmptyState>;
}
