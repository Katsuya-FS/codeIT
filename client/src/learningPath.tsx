import { useCallback, useEffect, useState } from "react";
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

function useLearningResource<T>(token: string | null, endpoint: string) {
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
  return { ...(result?.owner === token ? result : undefined), retry };
}

export function useLearningPath(token: string | null, student: boolean) {
  const catalog = useLearningResource<CourseModule[]>(token, "/lessons");
  const progress = useLearningResource<Progress>(student ? token : null, "/me/progress");
  const refresh = progress.retry;
  useEffect(() => {
    if (!student || !token) return;
    window.addEventListener("codeit-progress-updated", refresh);
    return () => window.removeEventListener("codeit-progress-updated", refresh);
  }, [student, token, refresh]);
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

export function PathMeter({ name, count, total }: { name: string; count: number; total: number }) {
  return <div className="path-meter"><span><b>{count} of {total}</b> lessons completed</span>
    <progress aria-label={name + " lesson progress"} value={count} max={total}/></div>;
}

export function LearningFeedback({ state, student }: { state: ReturnType<typeof useLearningPath>; student: boolean }) {
  const { catalog, progress } = state;
  return <>{catalog.error ? <p role="status">Lessons could not load. <button className="text-button" onClick={catalog.retry}>Retry lessons</button></p>
    : !catalog.data && <p role="status">Loading lessons…</p>}
    {student && (progress.error ? <p role="status">Your progress could not load. <button className="text-button" onClick={progress.retry}>Retry progress</button></p>
    : !progress.data && <p role="status">Loading your progress…</p>)}</>;
}
