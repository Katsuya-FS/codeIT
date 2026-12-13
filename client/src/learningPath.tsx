import { Skeleton } from "./Feedback";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { apiFetch } from "./api";
import javaLogo from "./assets/languages/java.svg";
import pythonLogo from "./assets/languages/python.svg";
import csharpLogo from "./assets/languages/csharp.svg";

export const tracks = [
  { slug: "java", name: "Java", description: "Organize a program into classes and methods, then put them to work in coding challenges.", logo: javaLogo },
  { slug: "python", name: "Python", description: "Write small scripts that turn a sequence of steps into a working program.", logo: pythonLogo },
  { slug: "csharp", name: "C#", description: "Build programs with C# types and methods while learning the foundations of .NET.", logo: csharpLogo },
];
type Lesson = { id: string; title: string; sequence: number; currentVersion: { id: string } | null };
export type CourseModule = { id: string; title: string; sequence: number; language: string; lessons: Lesson[] };
type Progress = {
  completedLessons: { lessonId: string }[]; total: number; completedChallengeCount: number;
  availableLessonCount: number; availableChallengeCount: number; totalPoints: number; level: number; levelProgressPercent: number;
};
export type ChallengeProgress = {
  id: string;
  title: string;
  language: string;
  sequence: number;
  completed: boolean | number;
};

export function useLearningResource<T>(token: string | null, endpoint: string, refreshOnProgress = false) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ owner: string; data?: T; error?: boolean }>();
  useEffect(() => {
    if (!token) return;
    let active = true;
    void apiFetch(endpoint).then(async response => {
      if (!response.ok) throw Error();
      const data: T = await response.json();
      if (active) setResult({ owner: token, data });
    }).catch(() => { if (active) setResult({ owner: token, error: true }); });
    return () => { active = false; };
  }, [endpoint, token, attempt]);
  const retry = useCallback(() => setAttempt(n => n + 1), []);
  useEffect(() => {
    if (!token || !refreshOnProgress) return;
    window.addEventListener("codeit-progress-updated", retry);
    return () => window.removeEventListener("codeit-progress-updated", retry);
  }, [token, refreshOnProgress, retry]);
  return { ...(result?.owner === token ? result : undefined), retry };
}

export function useLearningPath(token: string | null, student: boolean) {
  const catalog = useLearningResource<CourseModule[]>(token, "/lessons");
  const progress = useLearningResource<Progress>(student ? token : null, "/me/progress", true);
  const seen = new Set<string>();
  const modules = [...(catalog.data ?? [])].sort((a,b) => a.sequence - b.sequence).map(module => ({
    ...module, lessons: [...module.lessons].sort((a,b) => a.sequence - b.sequence).filter(lesson => {
      if (!lesson.currentVersion || seen.has(lesson.id)) return false;
      seen.add(lesson.id);
      return true;
    }),
  })).filter(module => module.lessons.length);
  const completed = progress.data ? new Set(progress.data.completedLessons.map(row => row.lessonId)) : null;
  return { modules, completed, catalog, progress };
}

export function languagePath(modules: CourseModule[], slug: string, completed: Set<string> | null) {
  const chapters = modules.filter(module => module.language === slug);
  const lessons = chapters.flatMap(module => module.lessons);
  const count = lessons.filter(lesson => completed?.has(lesson.id)).length;
  const next = completed ? lessons.find(lesson => !completed.has(lesson.id)) : undefined;
  return { chapters, lessons, count, next, total: lessons.length, finished: lessons.length > 0 && count === lessons.length };
}

export function PathMeter({ name, count, total, activity = "lesson" }: {
  name: string;
  count: number;
  total: number;
  activity?: "lesson" | "challenge";
}) {
  return <div className="path-meter"><span><b>{count} of {total}</b> {activity}s completed</span>
    <progress aria-label={`${name} ${activity} progress`} value={count} max={total}/></div>;
}

export function DashboardTrack({ track, to, action, progress, emptyMessage }: {
  track: (typeof tracks)[number];
  to: string;
  action: string;
  progress?: { count: number; total: number; activity?: "lesson" | "challenge" };
  emptyMessage?: string;
}) {
  return (
    <Link className="dashboard-track" to={to}>
      <img src={track.logo} width={40} height={40} alt="" />
      <div>
        <strong>{track.name}</strong>
        {progress && <PathMeter name={track.name} {...progress} />}
        {emptyMessage && <small>{emptyMessage}</small>}
        <span>{action} {track.name} <ArrowRight size={14} aria-hidden="true" /></span>
      </div>
    </Link>
  );
}

export function useChallengeCatalog(token: string | null, student: boolean) {
  const catalog = useLearningResource<ChallengeProgress[]>(token, "/challenges?language=all", student);
  return { ...catalog, loading: Boolean(token && !catalog.data && !catalog.error) };
}

export function ChallengeProgressPanel({ catalog, student }: { catalog: ReturnType<typeof useChallengeCatalog>; student: boolean }) {
  return (
    <section className="panel activity-panel">
      <div className="panel-heading">
        <h2>Challenge progress</h2>
        <Link className="text-button" to="/challenges">
          Explore challenges <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </div>
      {catalog.error ? (
        <p role="status">Challenges could not load. <button className="text-button" onClick={catalog.retry}>Retry challenges</button></p>
      ) : catalog.loading && <Skeleton label="Loading challenges" />}
      {!catalog.loading && !catalog.error && <div className="dashboard-paths">
        {tracks.map((track) => {
          const challenges = catalog.data?.filter((item) => item.language === track.slug) ?? [];
          const total = challenges.length;
          const count = challenges.filter((item) => item.completed).length;
          const next = student ? challenges.sort((a, b) => a.sequence - b.sequence).find((item) => !item.completed) : undefined;
          const query = new URLSearchParams({ language: track.slug });
          if (next) query.set("challenge", next.id);
          const action = !student || !total ? "Explore" : count === total ? "Review" : count ? "Continue" : "Start";
          return (
            <DashboardTrack
              key={track.slug}
              track={track}
              to={`/challenges?${query}`}
              action={action}
              progress={student && total > 0 ? { count, total, activity: "challenge" } : undefined}
              emptyMessage={catalog.data && !total ? "No challenges yet" : undefined}
            />
          );
        })}
      </div>}
    </section>
  );
}

export function LearningFeedback({ state, student }: { state: ReturnType<typeof useLearningPath>; student: boolean }) {
  const { catalog, progress } = state;
  return <>{catalog.error ? <p role="status">Lessons could not load. <button className="text-button" onClick={catalog.retry}>Retry lessons</button></p>
    : !catalog.data && <Skeleton label="Loading lessons" />}
    {student && (progress.error ? <p role="status">Your progress could not load. <button className="text-button" onClick={progress.retry}>Retry progress</button></p>
    : !progress.data && <Skeleton label="Loading your progress" rows={1} />)}</>;
}
