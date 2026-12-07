import { DataSource, EntityManager } from 'typeorm';

type ProgressReader = DataSource | EntityManager;

export async function completedLessonCounts(db: ProgressReader, userIds: string[]) {
  if (!userIds.length) return new Map<string, number>();
  const rows = await db.query<{ userId: string; total: string | number }[]>(`SELECT completion.student_user_id AS userId, COUNT(DISTINCT lesson.id) AS total
    FROM LessonCompletions completion INNER JOIN LessonVersions version ON version.id = completion.lesson_version_id
    INNER JOIN Lessons lesson ON lesson.id = version.lesson_id
    WHERE completion.student_user_id IN (${userIds.map(() => '?').join(', ')}) GROUP BY completion.student_user_id`, userIds);
  return new Map(rows.map(({ userId, total }) => [userId, Number(total)]));
}

export async function publishedLessonCount(db: ProgressReader) {
  const [availableLessons] = await db.query("SELECT COUNT(DISTINCT lesson.id) AS total FROM `Lessons` lesson INNER JOIN `CourseModules` module ON module.id = lesson.module_id INNER JOIN `LessonVersions` version ON version.lesson_id = lesson.id WHERE lesson.status = 'published' AND module.status = 'published' AND version.status = 'published'");
  return Number(availableLessons?.total ?? 0);
}

export function learnerLevel(totalPoints: number, completedLessons: number, availableLessons: number) {
  const lessonsComplete = availableLessons > 0 && completedLessons >= availableLessons;
  return { level: Math.floor(totalPoints / 100) + 1 + Number(lessonsComplete), lessonsComplete };
}

export async function studentSummary(db: DataSource, userId: string) {
  const lessonCounts = await completedLessonCounts(db, [userId]);
  const [challengeStats] = await db.query('SELECT COUNT(*) AS total FROM `StudentChallengeCompletions` WHERE student_user_id = ?', [userId]);
  const availableLessonCount = await publishedLessonCount(db);
  const [points] = await db.query('SELECT COALESCE(SUM(points_delta),0) AS total FROM `PointLedgerEntries` WHERE student_user_id = ?', [userId]);
  const total = lessonCounts.get(userId) ?? 0;
  const totalPoints = Number(points?.total ?? 0);
  const { level, lessonsComplete } = learnerLevel(totalPoints, total, availableLessonCount);
  const currentLevelExp = totalPoints % 100;
  return { level, total, completedChallengeCount: Number(challengeStats.total), availableLessonCount, totalPoints, lessonsComplete, currentLevelExp };
}
