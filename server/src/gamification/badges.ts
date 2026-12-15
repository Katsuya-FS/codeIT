import type { DataSource, EntityManager } from 'typeorm';
import { milestones } from '../learning/journey';
import { BadRequestException, NotFoundException } from '../http/errors';

export const featuredLimit = 3;

// Paths, reward celebrations and profiles all use the same built-in curriculum rules.
export function badgeMilestones(lessonIds: string[], challengeIds: string[]) {
  const counts = milestones(lessonIds, challengeIds);
  return Object.fromEntries(Object.entries(counts).map(([language, values]) => {
    const { lessonCount, challengeCount, project } = values;
    const earnedBadgeKeys: string[] = [];
    if (lessonCount >= 1) earnedBadgeKeys.push('first-steps');
    if (challengeCount >= 1) earnedBadgeKeys.push('first-solution');
    if (lessonCount >= 5) earnedBadgeKeys.push('knowledge-explorer');
    if (challengeCount >= 5) earnedBadgeKeys.push('problem-solver');
    if (lessonCount >= 10) earnedBadgeKeys.push('fundamentals-scholar');
    if (project) earnedBadgeKeys.push('project-builder');
    if (lessonCount >= 10 && challengeCount >= 15) earnedBadgeKeys.push('language-champion');
    return [language, { ...values, earnedBadgeKeys }];
  }));
}

async function earnedBadges(db: DataSource | EntityManager, userId: string) {
  const rows = await db.query<{ lessonId: string | null; challengeId: string | null }[]>(
    `SELECT version.lesson_id AS lessonId, NULL AS challengeId
     FROM LessonCompletions completion JOIN LessonVersions version ON version.id = completion.lesson_version_id
     WHERE completion.student_user_id = ?
     UNION ALL
     SELECT NULL, challenge_id FROM StudentChallengeCompletions WHERE student_user_id = ?`, [userId, userId]);
  const progress = badgeMilestones(rows.flatMap(row => row.lessonId ?? []), rows.flatMap(row => row.challengeId ?? []));
  return Object.entries(progress).flatMap(([language, values]) => values.earnedBadgeKeys.map(key => language + ':' + key));
}

export async function profileBadges(db: DataSource, userId: string, owner: boolean) {
  const [row] = await db.query('SELECT featured_badge_ids FROM StudentProfiles WHERE user_id = ?', [userId]);
  const saved = row?.featured_badge_ids;
  const ids: unknown = typeof saved === 'string' ? JSON.parse(saved) : saved;
  const selected: string[] = Array.isArray(ids) ? ids : [];
  if (!owner && !selected.length) return { featuredBadgeIds: [] };
  const earnedBadgeIds = await earnedBadges(db, userId);
  const featuredBadgeIds = selected.filter(id => earnedBadgeIds.includes(id)).slice(0, featuredLimit);
  return owner ? { earnedBadgeIds, featuredBadgeIds } : { featuredBadgeIds };
}

export async function saveBadges(db: DataSource, userId: string, badgeIds: string[]) {
  return db.transaction(async manager => {
    const [profile] = await manager.query('SELECT user_id FROM StudentProfiles WHERE user_id = ? FOR UPDATE', [userId]);
    if (!profile) throw new NotFoundException('Student profile not found.');
    const earnedBadgeIds = await earnedBadges(manager, userId);
    if (badgeIds.some(id => !earnedBadgeIds.includes(id))) {
      throw new BadRequestException('Choose badges you have earned.');
    }
    await manager.query('UPDATE StudentProfiles SET featured_badge_ids = ? WHERE user_id = ?',
      [JSON.stringify(badgeIds), userId]);
    return { earnedBadgeIds, featuredBadgeIds: badgeIds };
  });
}
