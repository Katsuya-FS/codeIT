import { BadRequestException } from '../http/errors';

const titles = [
  { id: 'code-rookie', level: 1 },
  { id: 'bug-hunter', level: 2 },
  { id: 'code-builder', level: 3 },
  { id: 'code-strategist', level: 5 },
  { id: 'code-master', level: 8 },
];

export function resolveTitles(level: number, highest: number, selected: string | null) {
  const highestEarnedLevel = Math.max(1, level, highest ?? 1);
  const earnedTitleIds = titles.filter(title => title.level <= highestEarnedLevel).map(title => title.id);
  const automatic = !selected || !earnedTitleIds.includes(selected);
  const activeTitleId = automatic ? earnedTitleIds[earnedTitleIds.length - 1] : selected;
  return { activeTitleId, automatic, earnedTitleIds, highestEarnedLevel };
}

export function selectTitle(level: number, highest: number, titleId: string | null) {
  const state = resolveTitles(level, highest, titleId);
  if (titleId !== null && state.automatic) throw new BadRequestException('Choose a title you have earned.');
  return state;
}

// Match learnerLevel at the point of award. A later curriculum change can remove
// the completion bonus, but earned titles stay in the collection.
export async function recordEarnedLevels(db: { query(sql: string, params?: unknown[]): Promise<unknown> }, userId?: string, legacy = false) {
  await db.query(`UPDATE StudentProfiles profile
    CROSS JOIN (
      SELECT COUNT(DISTINCT lesson.id) AS available FROM Lessons lesson
      JOIN CourseModules m ON m.id = lesson.module_id AND m.status = 'published'
      JOIN LessonVersions v ON v.lesson_id = lesson.id AND v.status = 'published'
      WHERE lesson.status = 'published'
    ) curriculum
    SET profile.highest_earned_level = GREATEST(profile.highest_earned_level,
      1 + FLOOR((SELECT COALESCE(SUM(points_delta), 0) FROM PointLedgerEntries
        WHERE student_user_id = profile.user_id) / 100)
      + IF(${legacy ? '' : 'profile.college_bonus OR '} (curriculum.available > 0 AND curriculum.available <= (
          SELECT COUNT(DISTINCT version.lesson_id) FROM LessonCompletions completion
          JOIN LessonVersions version ON version.id = completion.lesson_version_id
          WHERE completion.student_user_id = profile.user_id
        )), 1, 0))
    ${userId ? 'WHERE profile.user_id = ?' : ''}`, userId ? [userId] : []);
}
