import { DataSource } from 'typeorm';

export async function studentSummary(db: DataSource, userId: string) {
  const [lessonStats] = await db.query('SELECT COUNT(DISTINCT lesson.id) AS total FROM `LessonCompletions` completion INNER JOIN `LessonVersions` version ON version.id = completion.lesson_version_id INNER JOIN `Lessons` lesson ON lesson.id = version.lesson_id WHERE completion.student_user_id = ?', [userId]);
  const [challengeStats] = await db.query('SELECT COUNT(*) AS total FROM `StudentChallengeCompletions` WHERE student_user_id = ?', [userId]);
  const [availableLessons] = await db.query("SELECT COUNT(DISTINCT lesson.id) AS total FROM `Lessons` lesson INNER JOIN `CourseModules` module ON module.id = lesson.module_id INNER JOIN `LessonVersions` version ON version.lesson_id = lesson.id WHERE lesson.status = 'published' AND module.status = 'published' AND version.status = 'published'");
  const [points] = await db.query('SELECT COALESCE(SUM(points_delta),0) AS total FROM `PointLedgerEntries` WHERE student_user_id = ?', [userId]);
  const total = Number(lessonStats?.total ?? 0);
  const availableLessonCount = Number(availableLessons?.total ?? 0);
  const totalPoints = Number(points?.total ?? 0);
  const expLevel = Math.floor(totalPoints / 100) + 1;
  const lessonsComplete = availableLessonCount > 0 && total >= availableLessonCount;
  const level = expLevel + (lessonsComplete ? 1 : 0);
  const currentLevelExp = totalPoints % 100;
  return { level, total, completedChallengeCount: Number(challengeStats.total), availableLessonCount, totalPoints, lessonsComplete, currentLevelExp };
}
