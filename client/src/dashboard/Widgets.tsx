import { type ReactNode, useState } from "react";
import { ArrowRight, Bell, BookOpen, CheckCircle2, ChevronDown, ChevronRight, Code2, ListChecks, type LucideIcon } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { EmptyState } from "../Feedback";
import { ResourceState } from "../components/ResourceState";
import { SwipeRow } from "../SwipeRow";
import { LanguageSelect } from "../components/LanguageSelect";
import { tracks, type Progress } from "../learningPath";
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
  const [params, setParams] = useSearchParams();
  const entries = [
    ...data.completedLessons.map(row => ({ id: row.lessonId, title: row.lessonTitle, date: row.completedAt,
      language: row.language ?? "general", icon: BookOpen, label: "Lesson" })),
    ...(data.completedChallenges ?? []).map(row => ({ id: row.id, title: row.title, date: row.completedAt,
      language: row.language ?? "general", icon: Code2, label: "Challenge" })),
  ].sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  if (!entries.length) return <EmptyState>Your first completion will appear here. <Link to="/learning-paths">Choose a language</Link></EmptyState>;

  const rawType = full && params.get("activity");
  const type = rawType === "lesson" || rawType === "challenge" ? rawType : "all";
  const Activity = type === "lesson" ? BookOpen : type === "challenge" ? Code2 : ListChecks;
  const general = entries.some(row => row.language === "general");
  const rawLanguage = full && params.get("language");
  const language = rawLanguage && (tracks.some(t => t.slug === rawLanguage) || (general && rawLanguage === "general"))
    ? rawLanguage : "all";
  const matches = entries.filter(row => (type === "all" || row.label.toLowerCase() === type)
    && (language === "all" || row.language === language));
  function filter(activity: string, language: string) {
    const next = new URLSearchParams(params);
    if (activity === "all") next.delete("activity"); else next.set("activity", activity);
    if (language === "all") next.delete("language"); else next.set("language", language);
    setParams(next, { replace: true });
  }
  return <>
    {full && <>
      <div className="learning-filters">
        <label className="activity-select">
          <Activity size={19} aria-hidden="true" />
          <select value={type} aria-label="Activity type" onChange={event => filter(event.target.value, language)}>
            <option value="all">All activities</option><option value="lesson">Lessons</option><option value="challenge">Challenges</option>
          </select>
          <ChevronDown size={16} aria-hidden="true" />
        </label>
        <LanguageSelect value={language} onChange={value => filter(type, value)} filter general={general} />
        {(type !== "all" || language !== "all") &&
          <button className="text-button" onClick={() => filter("all", "all")}>Clear filters</button>}
      </div>
      <p className="history-count" role="status">{matches.length} {matches.length === 1 ? "completion" : "completions"}</p>
    </>}
    <HistoryRows key={type + language} entries={matches} full={full} />
  </>;
}

function HistoryRows({ entries, full }: {
  entries: { id: string; title: string; date: string; language: string; icon: LucideIcon; label: string }[];
  full: boolean;
}) {
  const [limit, setLimit] = useState(25);
  if (!entries.length) return <EmptyState>No completions match these filters.</EmptyState>;
  return <>{entries.slice(0, full ? limit : 3).map(({ id, title, date, language, icon: Icon, label }) =>
    <div className="dash-row" key={label + id + date}><Icon size={18} />
      <span>{title}<small>{label} · {tracks.find(t => t.slug === language)?.name ?? "General"} · {new Date(date).toLocaleDateString()}</small></span>
      <CheckCircle2 aria-label="Completed" size={17} /></div>)}
    {full && limit < entries.length && <button className="text-button" onClick={() => setLimit(value => value + 25)}>Show earlier completions</button>}</>;
}
