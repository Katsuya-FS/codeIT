import { Skeleton } from "./Feedback";
import { Check } from "lucide-react";
import { useEffect, useState } from "react";
import { languagePath, tracks, useLearningResource, type ChallengeProgress, type CourseModule } from "./learningPath";
import "./weekly-practice.css";

type Progress = {
  startsOn: string;
  endsOn: string;
  endsAt: string;
  timezone: "Asia/Manila";
  targetDays: number;
  practiceDays: string[];
  milestoneEarned: boolean;
  lastLanguage: string | null;
};

type Props = {
  token: string;
  modules: CourseModule[] | undefined;
  completed: Set<string> | null;
  challenges: ChallengeProgress[] | undefined;
};

const trackPicker = { to: "/learning-paths", label: "Browse language tracks" };
const dayInMs = 86_400_000;
const dayFormat = new Intl.DateTimeFormat("en", { weekday: "short", timeZone: "UTC" });
const fullDayFormat = new Intl.DateTimeFormat("en", { weekday: "long", month: "short", day: "numeric", timeZone: "UTC" });
const rangeFormat = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" });

export function nextActivity(lastLanguage: string | null, { modules, completed, challenges }: Pick<Props, "modules" | "completed" | "challenges">) {
  const current = tracks.find(track => track.slug === lastLanguage);
  if (!current || !modules || !completed) return trackPicker;

  for (const track of [current, ...tracks.filter(track => track !== current)]) {
    const lesson = languagePath(modules, track.slug, completed).next;
    if (lesson) return { to: `/lessons/${encodeURIComponent(lesson.id)}`, label: lesson.title, context: `${track.name} lesson` };
    const challenge = challenges
      ?.filter(item => item.language === track.slug && !item.completed)
      .sort((a, b) => a.sequence - b.sequence)[0];
    if (challenge) {
      const query = new URLSearchParams({ language: track.slug, challenge: challenge.id });
      return { to: `/challenges?${query}`, label: challenge.title, context: `${track.name} challenge` };
    }
    // Wait for this track's challenge catalog before suggesting a different track.
    if (!challenges) break;
  }
  return trackPicker;
}

export function useWeeklyPractice(token: string) {
  const resource = useLearningResource<Progress>(token, "/me/weekly-practice", true);
  const { data, retry } = resource;
  const endsAt = data?.endsAt;
  useEffect(() => {
    if (!endsAt) return;
    const reset = Date.parse(endsAt);
    const timeout = window.setTimeout(retry, Math.max(1000, reset - Date.now() + 1000));
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible" && Date.now() >= reset) retry();
    };
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      window.clearTimeout(timeout);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [endsAt, retry]);

  return resource;
}

export default function WeeklyPractice({ data, retry, error, userId }: ReturnType<typeof useWeeklyPractice> & { userId: string }) {
  const [celebrate, setCelebrate] = useState(false);
  useEffect(() => {
    if (!data) return;
    const key = "codeit.weekly." + userId;
    try {
      const previous = sessionStorage.getItem(key);
      sessionStorage.setItem(key, data.startsOn + "/" + data.milestoneEarned);
      if (data.milestoneEarned && previous === data.startsOn + "/false") setCelebrate(true);
    } catch { /* The milestone remains visible without storage. */ }
  }, [data, userId]);
  if (!data || error) {
    return (
      <section className="panel weekly-practice" aria-label="Weekly practice goal">
        <h2>Weekly practice goal</h2>
        {error ? <p role="status">Weekly practice could not load.</p> : <Skeleton label="Loading weekly practice" rows={2} />}
        {error && <button className="text-button" type="button" onClick={retry}>Retry weekly practice</button>}
      </section>
    );
  }

  const start = new Date(`${data.startsOn}T00:00:00Z`);
  const end = new Date(`${data.endsOn}T00:00:00Z`);
  const activeDays = new Set(data.practiceDays);


  return (
    <section className="panel weekly-practice" aria-labelledby="weekly-practice-title">
      <div className="weekly-practice-main">
        <header className="weekly-practice-heading">
          <h2 id="weekly-practice-title">Weekly practice goal</h2>
          <span>{rangeFormat.formatRange(start, end)} · Manila time</span>
        </header>
        <p className="weekly-practice-summary" aria-live="polite">
          {data.milestoneEarned ? (
            <><strong><span className="weekly-award"><Check size={15} aria-hidden="true" />
              {celebrate && <span className="reward-particles" aria-hidden="true">{Array.from({ length: 8 }, (_, i) => <i key={i} style={{ rotate: `${i * 45}deg` }}/>)}</span>}
            </span> Weekly milestone earned</strong><span>{activeDays.size} practice days this week</span></>
          ) : (
            <><strong>{activeDays.size} of {data.targetDays} practice days</strong><span>Finish a new lesson, pass a new challenge, or submit a classroom quiz.</span></>
          )}
        </p>
        <ol className="weekly-practice-calendar" aria-label="Practice days this week">
          {Array.from({ length: 7 }, (_, index) => {
            const date = new Date(start.getTime() + index * dayInMs);
            const dateKey = date.toISOString().slice(0, 10);
            const practiced = activeDays.has(dateKey);
            return (
              <li key={dateKey} className={practiced ? "weekly-practiced" : undefined}>
                <time dateTime={dateKey} aria-label={`${fullDayFormat.format(date)}, ${practiced ? "practice recorded" : "no practice recorded"}`}>
                  {dayFormat.format(date)}
                </time>
                <span aria-hidden="true">{practiced ? <Check size={15} /> : date.getUTCDate()}</span>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
