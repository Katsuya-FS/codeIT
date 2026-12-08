import { route } from '../http/route';
import { BadRequestException } from '../http/errors';
import { DataSource } from 'typeorm';
import { UserAccount } from './entities/user-account.entity';

type CountRow = { total: string | number };

export class AdminDashboardController {
  constructor(private readonly db: DataSource) {}

  async summary(user: UserAccount) {
    const accountRows = await this.db.query("SELECT role_name AS roleName, COUNT(*) AS total FROM `UserAccounts` WHERE role_name IN ('Teacher','Student') GROUP BY role_name") as Array<{ roleName: string; total: string | number }>;
    const counts = new Map(accountRows.map((row) => [row.roleName, Number(row.total)]));
    const accounts = { students: counts.get('Student') ?? 0, teachers: counts.get('Teacher') ?? 0 };
    if (user.roleName === 'Admin') return accounts;
    const [lessonRows, challengeRows] = await Promise.all([
      this.db.query("SELECT COUNT(DISTINCT lesson.id) AS total FROM `Lessons` lesson INNER JOIN `LessonVersions` version ON version.lesson_id = lesson.id AND version.status = 'published' WHERE lesson.status = 'published'") as Promise<CountRow[]>,
      this.db.query("SELECT COUNT(*) AS total FROM `CodingChallenges` WHERE status = 'published'") as Promise<CountRow[]>,
    ]);
    return {
      ...accounts,
      publishedLessons: Number(lessonRows[0]?.total ?? 0),
      publishedChallenges: Number(challengeRows[0]?.total ?? 0),
    };
  }

  async lessons(pageValue = '1', limitValue = '10', searchValue = '', status = 'all', language = 'all') {
    const { page, limit, offset } = this.pagination(pageValue, limitValue);
    const search = searchValue.trim();
    if (search.length > 120) throw new BadRequestException('Content search must be 120 characters or fewer.');
    if (!['all', 'published', 'unpublished'].includes(status)) throw new BadRequestException('Invalid lesson publication filter.');
    if (!['all', 'java', 'python', 'csharp', 'other'].includes(language)) throw new BadRequestException('Choose Java, Python, C#, other, or all languages.');
    let where = status === 'all' ? '1=1' : status === 'published' ? "lesson.status = 'published' AND EXISTS (SELECT 1 FROM `LessonVersions` version WHERE version.lesson_id = lesson.id AND version.status = 'published')" : "lesson.status <> 'published'";
    if (language === 'java') where += " AND LOWER(module.title) LIKE '%java%'";
    if (language === 'python') where += " AND LOWER(module.title) LIKE '%python%'";
    if (language === 'csharp') where += " AND (LOWER(module.title) LIKE '%c#%' OR LOWER(module.title) LIKE '%csharp%' OR LOWER(module.title) LIKE '%c sharp%')";
    if (language === 'other') where += " AND LOWER(module.title) NOT LIKE '%java%' AND LOWER(module.title) NOT LIKE '%python%' AND LOWER(module.title) NOT LIKE '%c#%' AND LOWER(module.title) NOT LIKE '%csharp%' AND LOWER(module.title) NOT LIKE '%c sharp%'";
    const searchClause = search ? ' AND (lesson.title LIKE ? OR module.title LIKE ?)' : '';
    const params = search ? [`%${search}%`, `%${search}%`] : [];
    const [rows, countRows] = await Promise.all([
      this.db.query(`SELECT lesson.id, lesson.title, lesson.sequence, lesson.status, module.title AS moduleTitle,
        (SELECT MAX(version.version_number) FROM \`LessonVersions\` version WHERE version.lesson_id = lesson.id AND version.status = 'published') AS publishedVersion
        FROM \`Lessons\` lesson INNER JOIN \`CourseModules\` module ON module.id = lesson.module_id
        WHERE ${where}${searchClause} ORDER BY module.sequence ASC, lesson.sequence ASC LIMIT ? OFFSET ?`, [...params, limit, offset]),
      this.db.query(`SELECT COUNT(*) AS total FROM \`Lessons\` lesson INNER JOIN \`CourseModules\` module ON module.id = lesson.module_id WHERE ${where}${searchClause}`, params) as Promise<CountRow[]>,
    ]);
    return { data: rows, page, limit, total: Number(countRows[0]?.total ?? 0) };
  }

  async challenges(pageValue = '1', limitValue = '10', searchValue = '', language = 'all') {
    const { page, limit, offset } = this.pagination(pageValue, limitValue);
    const search = searchValue.trim();
    if (search.length > 120) throw new BadRequestException('Content search must be 120 characters or fewer.');
    if (!['all', 'java', 'python', 'csharp'].includes(language)) throw new BadRequestException('Choose Java, Python, C#, or all languages.');
    const languageClause = language === 'all' ? '' : ' AND language = ?';
    const searchClause = search ? ' AND title LIKE ?' : '';
    const params: Array<string> = [];
    if (language !== 'all') params.push(language);
    if (search) params.push(`%${search}%`);
    const [rows, countRows] = await Promise.all([
      this.db.query(`SELECT id, language, title, difficulty, sequence, status FROM \`CodingChallenges\` WHERE status = 'published'${languageClause}${searchClause} ORDER BY language ASC, sequence ASC LIMIT ? OFFSET ?`, [...params, limit, offset]),
      this.db.query(`SELECT COUNT(*) AS total FROM \`CodingChallenges\` WHERE status = 'published'${languageClause}${searchClause}`, params) as Promise<CountRow[]>,
    ]);
    return { data: rows, page, limit, total: Number(countRows[0]?.total ?? 0) };
  }

  private pagination(pageValue: string, limitValue: string) {
    if (!/^\d+$/.test(pageValue) || !/^\d+$/.test(limitValue)) throw new BadRequestException('Page and limit must be positive integers.');
    const page = Number(pageValue); const requestedLimit = Number(limitValue);
    if (!Number.isSafeInteger(page) || page < 1 || page > 1_000_000 || !Number.isSafeInteger(requestedLimit) || requestedLimit < 1) throw new BadRequestException('Page or limit is outside the supported range.');
    const limit = Math.min(100, requestedLimit);
    return { page, limit, offset: (page - 1) * limit };
  }
}

export const adminDashboardRoutes = (controller: AdminDashboardController) => [
  route('GET', '/admin/dashboard', { auth: ['Admin', 'Super Admin'] }, ({ user }) => controller.summary(user())),
  route('GET', '/admin/dashboard/lessons', { auth: ['Super Admin'] }, ({ query }) => controller.lessons(query('page'), query('limit'), query('search'), query('status'), query('language'))),
  route('GET', '/admin/dashboard/challenges', { auth: ['Super Admin'] }, ({ query }) => controller.challenges(query('page'), query('limit'), query('search'), query('language'))),
];
