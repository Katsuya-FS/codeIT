import { challenges } from '../fundamentals-v1/challenges';
import { lessons } from '../fundamentals-v1/lessons';
import { activities, practiceHints } from '../journey';
import { documentation } from '../documentation';
import { chapters, topics } from './topics';
import { collegeLessons } from './lessons';
import { codeTask, coding } from './code';
import { simulationTask } from './labs';

export const collegeTasks = collegeLessons.map((unit) => {
  const { sequence: n, language } = unit;
  const code = !!coding[n];
  const chapter = chapters.find((m) => m.id === unit.moduleId)!;
  return {
    id: unit.exercises[0],
    language,
    sequence: n + 5,
    difficulty: 'applied',
    lab: code ? undefined : n,
    ...(code ? codeTask(language, n) : simulationTask(n)),
    meta: {
      kind: code ? 'code' : 'simulation',
      subject: chapter.subject,
      module: chapter.label,
      project: n === chapter.end,
      lessonId: unit.id,
      skills: topics[n].skills,
    },
  };
});
const foundation = lessons.map((unit) => ({
  ...unit,
  details: {
    ...unit.details,
    language: unit.language,
    sequence: unit.sequence,
    ...activities(unit),
    documentation: documentation(unit.language, unit.sequence),
    minutes: 8,
    prior: lessons.find((l) => l.language === unit.language && l.sequence === unit.sequence - 1)?.details.title,
  },
}));
export const registry = [...foundation, ...collegeLessons];
export const byVersion = new Map(registry.map((u) => [u.versionId, u]));
const builtins = challenges.map((task) => {
  const lesson = lessons.find((l) => l.exercises.includes(task.id))!;
  return {
    ...task,
    hint: practiceHints.get(task.id),
    lab: undefined,
    meta: {
      kind: 'code',
      subject: 'CC2',
      module: lesson.sequence <= 6 ? 'Programming Foundations' : 'Applied Fundamentals',
      project: task.sequence === 15,
      lessonId: lesson.id,
      skills: lesson.details.title,
    },
  };
});
export const taskRegistry = new Map([...builtins, ...collegeTasks].map((t) => [t.id, t]));
export function moduleInfo(id: string, title: string) {
  const chapter = chapters.find((m) => m.id === id);
  if (chapter) return { subject: chapter.subject, label: chapter.label, language: chapter.language };
  return { label: title.replace(/^(Java|C#|Python)\s+/, '') || title };
}
export function lessonInfo(version: string) {
  const unit = byVersion.get(version);
  return unit
    ? {
        subject: 'subject' in unit.details ? unit.details.subject : 'CC2',
        skills: 'skills' in unit.details ? unit.details.skills : unit.details.title,
        number: unit.sequence,
      }
    : undefined;
}
