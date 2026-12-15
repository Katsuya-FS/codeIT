import { ArrowRight, BookOpen, Code2, Trophy } from "lucide-react";
import { Link } from "react-router-dom";
import { ResourceState } from "../components/ResourceState";
import { titleById } from "../levelTitles";
import { useChallengeCatalog, useLearningPath } from "../learningPath";
import WeeklyPractice, { nextActivity, useWeeklyPractice } from "../WeeklyPractice";
import { AttentionList, History, Panel, Retry, StatCard } from "./Widgets";
import { useDashboard } from "./useDashboard";

export default function StudentDashboard() {
  const { user, token, profile, updates, loading } = useDashboard();
  const { modules, completed, catalog, progress } = useLearningPath(token, true);
  const challenges = useChallengeCatalog(token, true);
  const week = useWeeklyPractice(token);
  const next = nextActivity(week.data?.lastLanguage ?? null, { modules, completed, challenges: challenges.data });
  const urgent = updates.find(item => item.priority);
  const data = progress.data;
  const total = (data?.availableLessonCount ?? 0) + (data?.availableChallengeCount ?? 0);
  const done = data ? Math.min(data.total, data.availableLessonCount) + Math.min(data.completedChallengeCount, data.availableChallengeCount) : 0;
  const waiting = loading || profile.loading || week.loading || catalog.loading || challenges.loading || progress.loading;
  return <ResourceState loading={waiting} label="Loading dashboard" layout="dashboard"><main className="dashboard">
    <h1>Welcome back, {user.displayName.split(" ")[0]}</h1>
    <div className="dash-split">
      <section className="resume-card" id="continue">
        <div className="resume-art" aria-hidden="true"><Code2 /><i /><i /><i /></div>
          <span>{urgent?.detail ?? ("context" in next ? next.context : "Learning paths")}</span>
          <h2>{urgent?.title ?? (total && done === total ? "Review your learning paths" : next.label)}</h2>
          {total > 0 && <div className="resume-meter">
            <progress aria-label="Overall activity completion" value={done} max={total} />
            {done} of {total} activities completed
          </div>}
          <Link to={urgent?.to ?? next.to}>{urgent ? urgent.id.startsWith("resume") ? "Resume quiz" : "View quizzes" :
            "context" in next ? "Continue learning" : "Explore tracks"} <ArrowRight size={17} /></Link>
      </section>
      <WeeklyPractice userId={user.id} {...week} />
    </div>
    {catalog.error && <Retry label="lessons" retry={catalog.retry} />}
    {challenges.error && <Retry label="challenges" retry={challenges.retry} />}
    {progress.error ? <Retry label="progress" retry={progress.retry} /> : data ?
      <div className="dash-stats">
        <StatCard icon={Trophy} label={titleById(profile.data?.titles?.activeTitleId ?? data.titles.activeTitleId).name} value={`Level ${data.level}`} to="/progress">
          <small>{data.totalPoints} EXP · {100 - data.levelProgressPercent} to next level</small>
          <progress value={data.levelProgressPercent} max={100} aria-label="Level progress" />
        </StatCard>
        <StatCard icon={BookOpen} label="Lessons finished" value={`${data.total} / ${data.availableLessonCount}`} to="/learning-paths" />
        <StatCard icon={Code2} label="Challenges solved" value={`${data.completedChallengeCount} / ${data.availableChallengeCount}`} to="/challenges" />
      </div> : null}
    <div className="dash-split">
      <Panel title="Needs attention" to="/notifications"><AttentionList /></Panel>
      <Panel title="Recent activity" to="/progress">{data ? <History data={data} /> :
        progress.error ? <Retry label="activity" retry={progress.retry} /> : null}</Panel>
    </div>
  </main></ResourceState>;
}
