import type { DataSource } from 'typeorm';
import { ForbiddenException } from '../http/errors';
import { route } from '../http/route';
import { courseModuleLanguage } from '../learning/course-language';

const targetDays = 3;
const timezone = 'Asia/Manila';
const secondsPerDay = 86_400;
// CodeIT's school calendar uses Philippine Standard Time (UTC+08:00).
const manilaOffsetSeconds = 8 * 3600;

function dateLabel(day: number) {
  return new Date(day * secondsPerDay * 1000).toISOString().slice(0, 10);
}

export function practiceWeek(now: Date) {
  const localDay = Math.floor((now.getTime() / 1000 + manilaOffsetSeconds) / secondsPerDay);
  const daysSinceMonday = (new Date(localDay * secondsPerDay * 1000).getUTCDay() + 6) % 7;
  const monday = localDay - daysSinceMonday;
  const startSeconds = monday * secondsPerDay - manilaOffsetSeconds;
  const endSeconds = startSeconds + 7 * secondsPerDay;
  return {
    startSeconds,
    endSeconds,
    startsOn: dateLabel(monday),
    endsOn: dateLabel(monday + 6),
  };
}

function practiceActivities(personal: boolean) {
  const owner = personal ? 'WHERE a.student_user_id = ?' : '';
  return `
    SELECT a.student_user_id, MIN(a.completed_at) AS happened_at
    FROM LessonCompletions a INNER JOIN LessonVersions v ON v.id = a.lesson_version_id
    ${owner}
    GROUP BY a.student_user_id, v.lesson_id
    UNION ALL
    SELECT a.student_user_id, a.completed_at AS happened_at
    FROM StudentChallengeCompletions a ${owner}
    UNION ALL
    SELECT a.student_user_id, a.submitted_at AS happened_at
    FROM ClassroomQuizAttempts a WHERE a.submitted_at IS NOT NULL ${personal ? 'AND a.student_user_id = ?' : ''}`;
}

// DATETIME values use the MySQL session time zone when written with CURRENT_TIMESTAMP.
// Convert them through that time zone before assigning a day on the school calendar.
const schoolDay = `FLOOR((UNIX_TIMESTAMP(activity.happened_at) + ${manilaOffsetSeconds}) / ${secondsPerDay})`;
const weekFilter = 'activity.happened_at >= FROM_UNIXTIME(?) AND activity.happened_at < FROM_UNIXTIME(?)';

type PracticeReader = Pick<DataSource, 'query'>;
type PracticeLanguage = 'java' | 'python' | 'csharp';

export async function readWeeklyPractice(db: PracticeReader, userId: string, now = new Date()) {
  const [profile] = await db.query('SELECT 1 FROM StudentProfiles WHERE user_id = ? LIMIT 1', [userId]);
  if (!profile) throw new ForbiddenException('A learner profile is required.');

  const week = practiceWeek(now);
  const [days, recent] = await Promise.all([
    db.query<Array<{ day: string | number }>>(`SELECT DISTINCT ${schoolDay} AS day
      FROM (${practiceActivities(true)}) activity
      WHERE ${weekFilter} AND activity.happened_at <= FROM_UNIXTIME(?) ORDER BY day`,
    [userId, userId, userId, week.startSeconds, week.endSeconds, now.getTime() / 1000]),
    db.query<Array<{ kind: 'lesson' | 'challenge'; languageHint: string }>>(`SELECT kind, languageHint FROM (
      SELECT 'lesson' AS kind, module.title AS languageHint, MAX(completion.completed_at) AS happened_at
      FROM LessonCompletions completion
      INNER JOIN LessonVersions version ON version.id = completion.lesson_version_id
      INNER JOIN Lessons lesson ON lesson.id = version.lesson_id
      INNER JOIN CourseModules module ON module.id = lesson.module_id
      WHERE completion.student_user_id = ? AND completion.completed_at <= FROM_UNIXTIME(?)
      GROUP BY module.id, module.title
      UNION ALL
      SELECT 'challenge' AS kind, challenge.language AS languageHint, MAX(completion.completed_at) AS happened_at
      FROM StudentChallengeCompletions completion
      INNER JOIN CodingChallenges challenge ON challenge.id = completion.challenge_id
      WHERE completion.student_user_id = ? AND completion.completed_at <= FROM_UNIXTIME(?)
      GROUP BY challenge.language
    ) recent ORDER BY happened_at DESC, kind, languageHint`,
    [userId, now.getTime() / 1000, userId, now.getTime() / 1000]),
  ]);
  const lastLanguage = recent
    .map(row => row.kind === 'lesson' ? courseModuleLanguage(row.languageHint) : row.languageHint)
    .find((language): language is PracticeLanguage => language === 'java' || language === 'python' || language === 'csharp') ?? null;
  const practiceDays = days.map(({ day }) => dateLabel(Number(day)));

  return {
    startsOn: week.startsOn,
    endsOn: week.endsOn,
    endsAt: new Date(week.endSeconds * 1000).toISOString(),
    timezone,
    targetDays,
    practiceDays,
    milestoneEarned: practiceDays.length >= targetDays,
    lastLanguage,
  };
}

export async function weeklyPracticeTotals(db: PracticeReader, week: ReturnType<typeof practiceWeek>) {
  const [totals] = await db.query<Array<{ active: string | number; returned: string | number; reachedGoal: string | number }>>(
    `SELECT COUNT(*) AS active, COUNT(CASE WHEN practice_days >= 2 THEN 1 END) AS returned,
      COUNT(CASE WHEN practice_days >= ? THEN 1 END) AS reachedGoal
    FROM (
      SELECT COUNT(DISTINCT ${schoolDay}) AS practice_days
      FROM (${practiceActivities(false)}) activity
      JOIN UserAccounts account ON account.id = activity.student_user_id
        AND account.role_name = 'Student' AND account.status = 'active'
      WHERE ${weekFilter} GROUP BY activity.student_user_id
    ) student_weeks`,
    [targetDays, week.startSeconds, week.endSeconds],
  );
  const active = Number(totals.active);
  const returned = Number(totals.returned);
  const goal = Number(totals.reachedGoal);
  return {
    weekStarting: week.startsOn,
    activeStudents: active,
    studentsReturningForAnotherDay: returned,
    returnRate: active ? Math.round(1000 * returned / active) / 10 : null,
    studentsReachingGoal: goal,
    goalRate: active ? Math.round(1000 * goal / active) / 10 : null,
  };
}

export function weeklyPracticeRoutes(db: PracticeReader) {
  return [route('GET', '/me/weekly-practice', { auth: ['Student'], headers: { 'Cache-Control': 'private, no-store' } },
    ({ user }) => readWeeklyPractice(db, user().id))];
}
