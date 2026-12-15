import { resolveTitles } from '../gamification/level-titles';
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

export function learnerLevel(totalPoints: number, completedLessons: number, availableLessons: number, retained = false) {
  const lessonsComplete = availableLessons > 0 && completedLessons >= availableLessons;
  return { level: Math.floor(totalPoints / 100) + 1 + Number(lessonsComplete || retained), lessonsComplete };
}

export async function studentSummary(db: ProgressReader, userId: string) {
  const lessonCounts = await completedLessonCounts(db, [userId]);
  const [challengeStats] = await db.query('SELECT COUNT(*) AS total FROM `StudentChallengeCompletions` WHERE student_user_id = ?', [userId]);
  const availableLessonCount = await publishedLessonCount(db);
  const [points] = await db.query(`SELECT profile.college_bonus, profile.highest_earned_level, profile.equipped_title_id,
    COALESCE(SUM(ledger.points_delta),0) AS total FROM StudentProfiles profile
    LEFT JOIN PointLedgerEntries ledger ON ledger.student_user_id = profile.user_id
    WHERE profile.user_id = ? GROUP BY profile.user_id, profile.college_bonus, profile.highest_earned_level, profile.equipped_title_id`, [userId]);
  const total = lessonCounts.get(userId) ?? 0;
  const totalPoints = Number(points?.total ?? 0);
  const { level, lessonsComplete } = learnerLevel(totalPoints, total, availableLessonCount, !!points?.college_bonus);
  const currentLevelExp = totalPoints % 100;
  const titles = resolveTitles(level, points?.highest_earned_level, points?.equipped_title_id);
  return { titles, level, total, completedChallengeCount: Number(challengeStats.total), availableLessonCount, totalPoints, lessonsComplete, currentLevelExp };
}
