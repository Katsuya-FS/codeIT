import { resolveTitles } from './level-titles';
import { route } from '../http/route';
import { BadRequestException, NotFoundException } from '../http/errors';
import { DataSource, EntityManager } from 'typeorm';
import { UserAccount } from '../identity/entities/user-account.entity';
import { completedLessonCounts, learnerLevel, publishedLessonCount } from '../learning/student-summary';

const pageSize = 25;

type ScoreRow = {
  userId: string;
  highest: number;
  retained: number;
  selected: string | null;
  displayName: string;
  earnedPoints: number | string;
  placement: number | string;
  totalEntries: number | string;
};

function parsePage(value: unknown) {
  if (value === undefined) return 1;
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value) || !Number.isSafeInteger((Number(value) - 1) * pageSize)) {
    throw new BadRequestException('Page must be a positive integer in the supported range.');
  }
  return Number(value);
}

export class LeaderboardsService {
  constructor(private readonly db: DataSource) {}

  async list(viewer: UserAccount, page: number, classroomId?: string) {
    return this.db.transaction('REPEATABLE READ', async (reader) => {
      if (classroomId) await this.checkClassroomAccess(reader, viewer, classroomId);
      const membershipFilter = classroomId ? `AND EXISTS (
        SELECT 1 FROM ClassroomMemberships membership WHERE membership.classroom_id = ?
          AND membership.student_user_id = account.id AND membership.status = 'active'
      )` : '';
      const eligible = `
        SELECT account.id AS userId, account.display_name AS displayName, profile.college_bonus AS retained, profile.highest_earned_level AS highest, profile.equipped_title_id AS selected
        FROM UserAccounts account INNER JOIN StudentProfiles profile ON profile.user_id = account.id
        WHERE account.status = 'active' AND account.role_name = 'Student' ${membershipFilter}`;
      const scopeParams = classroomId ? [classroomId] : [];
      const scores = await reader.query<ScoreRow[]>(`WITH eligible AS (${eligible}), scores AS (
        SELECT eligible.userId, eligible.displayName, eligible.retained, eligible.highest, eligible.selected, COALESCE(SUM(ledger.points_delta), 0) AS earnedPoints
        FROM eligible LEFT JOIN PointLedgerEntries ledger ON ledger.student_user_id = eligible.userId
        GROUP BY eligible.userId, eligible.displayName, eligible.retained, eligible.highest, eligible.selected
      ) SELECT scores.*, RANK() OVER (ORDER BY earnedPoints DESC) AS placement, COUNT(*) OVER () AS totalEntries
        FROM scores ORDER BY earnedPoints DESC, displayName, userId LIMIT ? OFFSET ?`,
      [...scopeParams, pageSize, (page - 1) * pageSize]);

      if (!scores.length) {
        if (page === 1) return { page, pageSize, totalEntries: 0, entries: [] };
        const [counts] = await reader.query<{ totalEntries: number | string }[]>(`SELECT COUNT(*) AS totalEntries FROM (${eligible}) eligible`, scopeParams);
        return { page, pageSize, totalEntries: Number(counts.totalEntries), entries: [] };
      }

      const availableLessons = await publishedLessonCount(reader);
      const completed = await completedLessonCounts(reader, scores.map(({ userId }) => userId));
      const entries = scores.map(({ userId, displayName, earnedPoints: points, placement, retained, highest, selected }) => {
        const earnedPoints = Number(points);
        const { level } = learnerLevel(earnedPoints, completed.get(userId) ?? 0, availableLessons, !!retained);
        const { activeTitleId } = resolveTitles(level, highest, selected);
        return { rank: Number(placement), displayName, level, activeTitleId, earnedPoints, isYou: userId === viewer.id };
      });
      return { page, pageSize, totalEntries: Number(scores[0].totalEntries), entries };
    });
  }

  private async checkClassroomAccess(reader: EntityManager, viewer: UserAccount, classroomId: string) {
    const [allowed] = viewer.roleName === 'Teacher'
      ? await reader.query("SELECT id FROM Classrooms WHERE id = ? AND status = 'active' AND teacher_user_id = ?", [classroomId, viewer.id])
      : await reader.query(`SELECT room.id FROM Classrooms room INNER JOIN ClassroomMemberships membership ON membership.classroom_id = room.id
        WHERE room.id = ? AND room.status = 'active' AND membership.student_user_id = ? AND membership.status = 'active'`, [classroomId, viewer.id]);
    if (!allowed) throw new NotFoundException('Classroom not found.');
  }
}

export class LeaderboardsController {
  constructor(private readonly leaderboards: LeaderboardsService) {}

  overall(user: UserAccount, page: unknown) {
    return this.leaderboards.list(user, parsePage(page));
  }

  classroom(user: UserAccount, classroomId: string, page: unknown) {
    return this.leaderboards.list(user, parsePage(page), classroomId);
  }
}

export const leaderboardsRoutes = (controller: LeaderboardsController) => [
  route('GET', '/leaderboards/overall', { auth: ['Student', 'Teacher'], headers: { 'Cache-Control': 'private, no-store' } }, ({ user, query }) => controller.overall(user(), query('page'))),
  route('GET', '/classrooms/:classroomId/leaderboard', { auth: ['Student', 'Teacher'], headers: { 'Cache-Control': 'private, no-store' } }, ({ user, param, query }) => controller.classroom(user(), param('classroomId'), query('page'))),
];
