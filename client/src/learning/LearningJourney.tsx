import { useState } from "react";
import { ArrowRight, Check, Circle, CodeXml, Play } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import type { CourseModule, Exercise, Milestones, Progress } from "../learningPath";
import { badges, stageLabel } from "./achievements";

export function PracticeLinks({ tasks, lesson, solved }: {
  tasks: Exercise[]; lesson: string; solved: Set<string>;
}) {
  return <div className="journey-exercises">{tasks.map(task => {
    const done = solved.has(task.id);
    return <Link key={task.id} data-done={done}
      to={"/challenges?" + new URLSearchParams({ language: task.language, challenge: task.id, fromLesson: lesson })}>
      {done ? <Check size={17}/> : <CodeXml size={17}/>}
      <span>{task.title}<small>{done ? "Completed" : "Practice"} · {stageLabel(task.sequence)}</small></span>
      <ArrowRight size={16}/>
    </Link>;
  })}</div>;
}

function MilestoneBadges({ values }: { values: Milestones }) {
  const items = badges(values);
  const [selected, select] = useState<number>();
  const [hovered, hover] = useState<number>();
  const next = items.findIndex(item => !item.earned);
  const current = hovered ?? selected ?? (next < 0 ? items.length - 1 : next);
  const item = items[current];
  return <section className="milestone-panel glass-panel" aria-label="Language milestones">
    <div><h2>Milestone badges</h2><strong>{items.filter(b => b.earned).length} / {items.length} earned</strong></div>
    <div className="medal-trail">{items.map((badge,i) =>
      <button key={badge.name} aria-label={badge.name + (badge.earned ? ", earned" : ", " + badge.goal)}
        aria-pressed={current === i} data-earned={badge.earned}
        onPointerEnter={() => hover(i)} onPointerLeave={() => hover(undefined)}
        onClick={() => select(i)} onFocus={() => select(i)}>
        <badge.icon size={23} aria-hidden="true" />
        {badge.earned && <Check size={13}/>}
      </button>)}</div>
    <p aria-live="polite"><strong>{item.name}</strong> · {item.earned ? "Earned" : item.goal}</p>
    <small>Badges follow the built-in lessons and challenges for this language.</small>
  </section>;
}

export function LearningJourney({ chapters, nextId, completed, progress, language }: {
  chapters: CourseModule[]; nextId?: string; completed: Set<string> | null; progress?: Progress; language: string;
}) {
  const { pathname, search } = useLocation();
  const solved = new Set(progress?.completedChallenges.map(task => task.id));
  const values = progress?.milestones?.[language];
  return <div className="journey">
    {values && <MilestoneBadges values={values}/>}
    {chapters.map((module, index) => <section key={module.id} className="path-chapter">
      <span className="chapter-number">Chapter {index + 1}</span><h2>{module.title}</h2>
      <ol>{module.lessons.map(lesson => {
        const done = completed?.has(lesson.id);
        const next = lesson.id === nextId;
        return <li key={lesson.id} data-earned={done}>
          <Link className="mission-row" data-state={done ? "done" : next ? "next" : undefined} to={"/lessons/" + lesson.id}
            state={pathname === "/learning-paths" ? { lessonSearch: search } : undefined}>
            <span className="mission-node" aria-hidden="true">{done ? <Check size={18}/> : next ? <Play size={16}/> : <Circle size={16}/>}</span>
            <strong>{lesson.title}</strong>
            {(done || next) && <small>{done ? "Completed" : "Up next"}</small>}<ArrowRight size={16}/>
          </Link>
          {!!lesson.exercises?.length && <PracticeLinks tasks={lesson.exercises} lesson={lesson.id} solved={solved}/>}
        </li>;
      })}</ol>
    </section>)}
  </div>;
}
