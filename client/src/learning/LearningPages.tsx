import { useLayoutEffect } from "react";
import { ResourceState } from "../components/ResourceState";
import { LanguageSelect } from "../components/LanguageSelect";
import { PathHero, PathChapters } from "../Landing";
import { LearningJourney } from "./LearningJourney";
import { Link, useSearchParams } from "react-router-dom";
import { EmptyState } from "../Feedback";
import { ChallengeProgressPanel, DashboardTrack, languagePath, LearningFeedback, tracks, useChallengeCatalog, useLearningPath } from "../learningPath";
import { History, Panel, Retry } from "../dashboard/Widgets";
import { useDashboard } from "../dashboard/useDashboard";

function LanguageCards({ state }: { state: ReturnType<typeof useLearningPath> }) {
  return <div className="path-grid">{tracks.map(track => {
      const path = languagePath(state.modules, track.slug, state.completed);
      return <DashboardTrack key={track.slug} track={track} to={"/learning-paths?language=" + track.slug}
        action={!state.completed || !path.total ? "Explore" : path.finished ? "Review" : path.count ? "Continue" : "Start"}
        progress={state.completed && path.total ? { count: path.count, total: path.total } : undefined}
        emptyMessage={state.catalog.data && !path.total ? "No lessons yet" : undefined} />;
    })}</div>;
}

export function PathsPage() {
  const { user, token } = useDashboard();
  const student = user.role === "Student";
  const state = useLearningPath(token, student);
  const [params, setParams] = useSearchParams();
  const track = tracks.find(t => t.slug === params.get("language"));
  const general = state.modules.some(m => m.language === "general");
  const language = track?.slug ?? (general && params.get("language") === "general" ? "general" : "all");
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [language]);
  const q = params.get("q") ?? "";
  const term = q.trim().toLowerCase();
  function filter(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (!value || value === "all") next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: key === "q" });
  }
  const modules = state.modules.filter(m => language === "all" || m.language === language)
    .map(m => ({ ...m, lessons: m.lessons.filter(l => (m.title + " " + l.title).toLowerCase().includes(term)) }))
    .filter(m => m.lessons.length);
  const controls = <div className="learning-filters">
    <input aria-label="Search lessons" placeholder="Search lessons and modules" type="search" value={q} onChange={e => filter("q", e.target.value)} />
    <LanguageSelect value={language} onChange={value => filter("language", value)} filter general={general} />
  </div>;
  const results = modules.length ? <LearningJourney chapters={modules} language={language}
    completed={state.completed} progress={state.progress.data} /> :
    <EmptyState>No matching lessons. <button className="text-button" onClick={() => setParams({})}>Clear filters</button></EmptyState>;
  return <ResourceState loading={state.loading} label="Loading learning paths" layout={track ? "journey" : "cards"}>
    {track ? <main className="story track-page">
      <Link className="back-link" to="/learning-paths">← All learning paths</Link>
      <PathHero track={track} state={state} />
      {controls}
      <LearningFeedback state={state} student={student} />
      {state.catalog.data && (term ? results : <PathChapters key={track.slug} track={track} state={state} />)}
    </main> : <main className="dashboard">
      <h1>Learning paths</h1>
      {controls}
      <LearningFeedback student={student} state={state} />
      {state.catalog.data && (term || language === "general" ? results : <>
        <LanguageCards state={state} />
        {general && <Link to="/learning-paths?language=general">Browse general lessons</Link>}
      </>)}
    </main>}
  </ResourceState>;
}

export function ProgressPage() {
  const { token } = useDashboard();
  const state = useLearningPath(token, true);
  const challenges = useChallengeCatalog(token, true);
  const { data, error, retry } = state.progress;
  return <ResourceState loading={state.loading || challenges.loading} label="Loading progress" layout="progress">
    <main className="dashboard"><h1>My progress</h1>
    <div className="dash-split"><Panel title="Lesson progress" to="/learning-paths">
      <LearningFeedback state={state} student />
      {state.catalog.data && tracks.map(track => {
        const path = languagePath(state.modules, track.slug, state.completed);
        return <DashboardTrack track={track} key={track.slug} action="View" to={"/learning-paths?language=" + track.slug}
          progress={state.completed && path.total ? { count: path.count, total: path.total } : undefined} />;
      })}
    </Panel><ChallengeProgressPanel catalog={challenges} student /></div>
    <Panel title="Completion history">{data ? <History data={data} full /> : error &&
      <Retry label="completion history" retry={retry} />}</Panel>
    </main>
  </ResourceState>;
}
