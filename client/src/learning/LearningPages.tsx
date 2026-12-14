import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { EmptyState, Skeleton } from "../Feedback";
import { ChallengeProgressPanel, DashboardTrack, languagePath, LearningFeedback, tracks, useChallengeCatalog, useLearningPath, type CourseModule } from "../learningPath";
import { History, Panel, Retry } from "../dashboard/Widgets";
import { useDashboard } from "../dashboard/useDashboard";

export function PathsPage() {
  const { user, token } = useDashboard();
  const student = user.role === "Student";
  const state = useLearningPath(token, student);
  return <main className="dashboard"><h1>Learning paths</h1><LearningFeedback student={student} state={state}/>
    <div className="path-grid">{tracks.map(track => {
      const path = languagePath(state.modules, track.slug, state.completed);
      return <DashboardTrack key={track.slug} track={track} to={"/learn/" + track.slug}
        action={!state.completed || !path.total ? "Explore" : path.finished ? "Review" : path.count ? "Continue" : "Start"}
        progress={state.completed && path.total ? { count: path.count, total: path.total } : undefined}
        emptyMessage={state.catalog.data && !path.total ? "No lessons yet" : undefined} />;
    })}</div>
    <Link className="text-button" to="/lessons">Browse all lessons</Link>
  </main>;
}

function ModuleList({ modules, completed }: { modules: CourseModule[]; completed: Set<string> | null }) {
  const [limit, setLimit] = useState(6);
  return <>{modules.slice(0, limit).map(module => <Panel key={module.id} title={module.title}>
    {module.lessons.map(lesson => <div className="dash-row" key={lesson.id}>
      <Link to={"/lessons/" + lesson.id}>{lesson.title}<small>{completed?.has(lesson.id) ? "Completed" : "Lesson " + lesson.sequence}</small></Link>
    </div>)}
  </Panel>)}
    {limit < modules.length && <button className="button button-secondary" onClick={() => setLimit(limit + 6)}>Show more modules</button>}
  </>;
}

export function LessonsPage() {
  const { user, token } = useDashboard();
  const student = user.role === "Student";
  const state = useLearningPath(token, student);
  const [params, setParams] = useSearchParams();
  const language = params.get("language") ?? "all";
  const q = params.get("q") ?? "";
  function filter(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (!value || value === "all") next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  }
  const modules = state.modules.filter(m => language === "all" || m.language === language)
    .map(m => ({ ...m, lessons: m.lessons.filter(l => (m.title + " " + l.title).toLowerCase().includes(q.trim().toLowerCase())) }))
    .filter(m => m.lessons.length);
  return <main className="dashboard"><h1>Lessons</h1>
    <div className="list-filters">
      <input aria-label="Search lessons" placeholder="Search lessons and modules" type="search" value={q} onChange={e => filter("q", e.target.value)} />
      <select value={language} aria-label="Programming language" onChange={e => filter("language", e.target.value)}>
        <option value="all">All languages</option>{tracks.map(track => <option key={track.slug} value={track.slug}>{track.name}</option>)}
      </select>
    </div>
    <LearningFeedback student={student} state={state} />
    {state.catalog.data && (modules.length ? <ModuleList key={params.toString()} modules={modules} completed={state.completed}/> :
      <EmptyState>No matching lessons. <button className="text-button" onClick={() => setParams({})}>Clear filters</button></EmptyState>)}
  </main>;
}

export function ProgressPage() {
  const { token } = useDashboard();
  const state = useLearningPath(token, true);
  const challenges = useChallengeCatalog(token, true);
  const { data, error, retry } = state.progress;
  return <main className="dashboard"><h1>My progress</h1>
    <div className="dash-split"><Panel title="Lesson progress" to="/learning-paths">
      <LearningFeedback state={state} student />
      {tracks.map(track => {
        const path = languagePath(state.modules, track.slug, state.completed);
        return <DashboardTrack track={track} key={track.slug} action="View" to={"/learn/" + track.slug}
          progress={state.completed && path.total ? { count: path.count, total: path.total } : undefined} />;
      })}
    </Panel><ChallengeProgressPanel catalog={challenges} student /></div>
    <Panel title="Completion history">{data ? <History data={data} full /> : error ?
      <Retry label="completion history" retry={retry} /> : <Skeleton label="Loading history" />}</Panel>
  </main>;
}
