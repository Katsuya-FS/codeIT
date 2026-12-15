import { DashboardContext } from "../dashboard/useDashboard";
import { useState, useContext } from "react";
import { ArrowRight, Check, Circle, CodeXml, Play } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import type { CourseModule, Exercise, Milestones, Progress } from "../learningPath";
import { badges, stageLabel } from "./achievements";

export function PracticeLinks({ tasks, lesson, solved }: { tasks: Exercise[]; lesson: string; solved: Set<string> }) {
  return (
    <div className="journey-exercises">
      {tasks.map((task) => {
        const done = solved.has(task.id);
        return (
          <Link
            key={task.id}
            data-done={done}
            to={"/challenges?" + new URLSearchParams({ language: task.language, challenge: task.id, fromLesson: lesson })}
          >
            {done ? <Check size={17} /> : <CodeXml size={17} />}
            <span>
              {task.title}
              <small>
                {done ? "Completed" : task.project ? "Project" : "Practice"} ·{" "}
                {task.kind === "simulation" ? "Simulation" : (task.subject ?? stageLabel(task.sequence))}
              </small>
            </span>
            <ArrowRight size={16} />
          </Link>
        );
      })}
    </div>
  );
}

function MilestoneBadges({ values }: { values: Milestones }) {
  const items = badges(values);
  const [selected, select] = useState<number>();
  const [hovered, hover] = useState<number>();
  const next = items.findIndex((item) => !item.earned);
  const current = hovered ?? selected ?? (next < 0 ? items.length - 1 : next);
  const item = items[current];
  return (
    <section className="milestone-panel glass-panel" aria-label="Language milestones">
      <div>
        <h2>Milestone badges</h2>
        <strong>
          {items.filter((b) => b.earned).length} / {items.length} earned
        </strong>
      </div>
      <div className="medal-trail">
        {items.map((badge, i) => (
          <button
            key={badge.name}
            aria-label={badge.name + (badge.earned ? ", earned" : ", " + badge.goal)}
            aria-pressed={current === i}
            data-earned={badge.earned}
            onPointerEnter={() => hover(i)}
            onPointerLeave={() => hover(undefined)}
            onClick={() => select(i)}
            onFocus={() => select(i)}
          >
            <badge.icon size={23} aria-hidden="true" />
            {badge.earned && <Check size={13} />}
          </button>
        ))}
      </div>
      <p aria-live="polite">
        <strong>{item.name}</strong> · {item.earned ? "Earned" : item.goal}
      </p>
      <small>Based on the first 10 lessons and 15 challenges.</small>
    </section>
  );
}

function readVisit(language: string) {
  try {
    return sessionStorage.getItem("codeit.last." + language);
  } catch {
    return null;
  }
}

export function LearningJourney({
  chapters,
  nextId,
  completed,
  progress,
  language,
}: {
  chapters: CourseModule[];
  nextId?: string;
  completed: Set<string> | null;
  progress?: Progress;
  language: string;
}) {
  const { pathname, search } = useLocation();
  const solved = new Set(progress?.completedChallenges.map((task) => task.id));
  const values = progress?.milestones?.[language];
  const all = chapters.flatMap((m) => m.lessons);
  const suggested =
    all.find((l) => completed?.has(l.id) && l.exercises?.some((t) => !solved.has(t.id))) ?? all.find((l) => l.id === nextId);
  const owner = useContext(DashboardContext)?.user.id;
  const last = owner && readVisit(owner + "." + language);
  const recent = all.find((l) => l.id === last);
  const projects = progress?.projects?.filter((t) => t.language === language) ?? [];
  const searching = !!new URLSearchParams(search).get("q");
  return (
    <div className="journey" data-sidebar={!!values}>
      {values && (
        <aside className="path-side">
          <MilestoneBadges values={values} />
          <section className="glass-panel">
            {suggested && (
              <>
                <h2>Recommended practice</h2>
                <PracticeLinks
                  lesson={suggested.id}
                  tasks={(suggested.exercises ?? []).filter((t) => !solved.has(t.id)).slice(0, 1)}
                  solved={solved}
                />
              </>
            )}
            {recent && (
              <>
                <h2>Recently visited</h2>
                <Link to={"/lessons/" + recent.id}>{recent.title}</Link>
              </>
            )}
            <h2>Completed projects · {projects.length}</h2>
            <Link to="/progress#projects">View your portfolio →</Link>
          </section>
        </aside>
      )}
      <div className="modules">
        {chapters.map((module, index) => {
          const count = module.lessons.filter((l) => completed?.has(l.id)).length;
          const current = module.lessons.some((l) => l.id === nextId);
          return (
            <details
              key={module.id}
              className="path-chapter glass-panel"
              open={searching || current || (!nextId && index === 0)}
              data-current={current}
            >
              <summary>
                <span className="module-order">
                  {count === module.lessons.length ? <Check /> : String(index + 1).padStart(2, "0")}
                </span>
                <span>
                  <small>{module.subject ?? (module.lessons[0].subject ? "CC2" : "Instructor material")}</small>
                  <strong>
                    {language === "all" || language === "general"
                      ? module.title
                      : module.label === "Foundations"
                        ? "Programming Foundations"
                        : (module.label ?? module.title)}
                  </strong>
                </span>
                <small>
                  {count} / {module.lessons.length}
                </small>
              </summary>
              <ol>
                {module.lessons.map((lesson) => {
                  const done = completed?.has(lesson.id);
                  const next = lesson.id === nextId;
                  return (
                    <li key={lesson.id} data-earned={done}>
                      <Link
                        className="mission-row"
                        data-state={done ? "done" : next ? "next" : undefined}
                        to={"/lessons/" + lesson.id}
                        state={pathname === "/learning-paths" ? { lessonSearch: search } : undefined}
                      >
                        <span className="mission-node" aria-hidden="true">
                          {done ? <Check size={18} /> : next ? <Play size={16} /> : <Circle size={16} />}
                        </span>
                        <strong>{lesson.title}</strong>
                        {(done || next) && <small>{done ? "Completed" : "Up next"}</small>}
                        <ArrowRight size={16} />
                      </Link>
                      {!!lesson.exercises?.length && (
                        <PracticeLinks tasks={lesson.exercises} lesson={lesson.id} solved={solved} />
                      )}
                    </li>
                  );
                })}
              </ol>
            </details>
          );
        })}
      </div>
    </div>
  );
}
