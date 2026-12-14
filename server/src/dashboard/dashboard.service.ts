import type { DataSource } from 'typeorm';
import { ForbiddenException } from '../http/errors';
import type { UserAccount } from '../identity/entities/user-account.entity';

type Quiz = { id: string; title: string; room: string; classroomId: string; dueAt: Date | null; startedAt: Date | null; minutes: number | null };

export function upcomingQuizzes(rows: Quiz[], now = Date.now()) {
  return rows.map(row => {
    const limit = row.startedAt && row.minutes ? new Date(row.startedAt).getTime() + row.minutes * 60000 : Infinity;
    const deadline = Math.min(limit, row.dueAt ? new Date(row.dueAt).getTime() : Infinity);
    return { ...row, deadline, active: Boolean(row.startedAt) };
  }).filter(row => row.deadline > now && (row.active || row.deadline <= now + 48 * 3600000))
    .sort((a, b) => Number(b.active) - Number(a.active) || a.deadline - b.deadline)
    .map(({ id, title, classroomId, room, active, deadline }) => ({
      id, title, classroomId, room, kind: active ? 'resume' : 'quiz',
      dueAt: Number.isFinite(deadline) ? new Date(deadline).toISOString() : null,
    }));
}

export class DashboardService {
  constructor(private readonly db: Pick<DataSource, 'query'>) {}

  async summary(user: Pick<UserAccount, 'roleName' | 'id'>) {
    if (user.roleName === 'Teacher') return this.teacher(user.id);
    if (user.roleName !== 'Student') throw new ForbiddenException();
    const source = `FROM ClassroomMemberships m
      JOIN Classrooms c ON c.id=m.classroom_id AND c.status='active'
      JOIN StudentProfiles sp ON sp.user_id=m.student_user_id`;
    const scope = "m.student_user_id=? AND m.status='active'";
    const [quizzes, assignments] = await Promise.all([
      this.db.query<Quiz[]>(`SELECT q.id, q.title, c.id AS classroomId, c.name AS room, q.due_at AS dueAt,
        a.started_at AS startedAt, q.time_limit_minutes AS minutes
        ${source} JOIN ClassroomQuizzes q ON q.classroom_id=c.id
        LEFT JOIN ClassroomQuizAttempts a ON a.quiz_id=q.id AND a.student_user_id=m.student_user_id
        WHERE ${scope} AND a.submitted_at IS NULL AND (a.id IS NOT NULL OR q.due_at IS NOT NULL)`, [user.id]),
      this.db.query(`SELECT a.id, c.id AS classroomId, c.name AS room, ch.title, ch.id AS challengeId, ch.language,
        'challenge' AS kind ${source} JOIN ClassroomActivities a ON a.classroom_id=c.id
        JOIN CodingChallenges ch ON ch.id=a.challenge_id AND ch.status='published'
        LEFT JOIN StudentChallengeCompletions done ON done.challenge_id=ch.id AND done.student_user_id=m.student_user_id
        WHERE ${scope} AND done.id IS NULL ORDER BY a.created_at DESC`, [user.id]),
    ]);
    return { items: [...upcomingQuizzes(quizzes), ...assignments] };
  }

  private async teacher(id: string) {
    const source = "FROM Classrooms c JOIN TeacherProfiles tp ON tp.user_id=c.teacher_user_id";
    const scope = "c.teacher_user_id=? AND c.status='active'";
    const [rooms, [members], deadlines, reviews] = await Promise.all([
      this.db.query(`SELECT c.id, c.name, COUNT(r.id) AS pending ${source}
        LEFT JOIN ClassroomJoinRequests r ON r.classroom_id=c.id AND r.status='pending'
        WHERE ${scope} GROUP BY c.id, c.name, c.created_at ORDER BY c.created_at DESC`, [id]),
      this.db.query(`SELECT COUNT(DISTINCT m.student_user_id) AS total ${source}
        JOIN ClassroomMemberships m ON m.classroom_id=c.id AND m.status='active' WHERE ${scope}`, [id]),
      this.db.query<Quiz[]>(`SELECT q.id, q.title, c.id AS classroomId, c.name AS room, q.due_at AS dueAt
        ${source} JOIN ClassroomQuizzes q ON q.classroom_id=c.id WHERE ${scope} AND q.due_at IS NOT NULL`, [id]),
      this.db.query(`SELECT id, title, status AS kind, reviewed_at AS reviewedAt FROM TeacherLessonSubmissions
        WHERE teacher_user_id=? AND status IN ('approved','rejected') ORDER BY reviewed_at DESC LIMIT 5`, [id]),
    ]);
    const requests = rooms.filter((r: { pending: number }) => Number(r.pending) > 0)
      .map((r: { id: string; name: string; pending: number }) => ({
        id: r.id, classroomId: r.id, kind: 'join', title: r.name, count: Number(r.pending),
      }));
    return { classrooms: rooms.length, students: Number(members.total), rooms: rooms.slice(0, 3),
      items: [...requests, ...upcomingQuizzes(deadlines), ...reviews] };
  }
}
