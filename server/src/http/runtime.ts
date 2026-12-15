import { dashboardRoutes } from '../dashboard/dashboard.controller';
import { DashboardService } from '../dashboard/dashboard.service';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { ClassroomLessonsController, classroomLessonsRoutes } from '../classrooms/classroom-lessons.controller';
import { ClassroomLessonsService } from '../classrooms/classroom-lessons.service';
import { ClassroomQuizzesController, classroomQuizzesRoutes } from '../classrooms/classroom-quizzes.controller';
import { ClassroomQuizzesService } from '../classrooms/classroom-quizzes.service';
import { ClassroomsController, classroomsRoutes } from '../classrooms/classrooms.controller';
import { ClassroomsService } from '../classrooms/classrooms.service';
import { validateEnvironment } from '../config/environment';
import type { createDataSource } from '../create-data-source';
import { LeaderboardsController, LeaderboardsService, leaderboardsRoutes } from '../gamification/leaderboards';
import { weeklyPracticeRoutes } from '../gamification/weekly-practice';
import { AccountsController, accountsRoutes } from '../identity/accounts.controller';
import { AdminDashboardController, adminDashboardRoutes } from '../identity/admin-dashboard.controller';
import { AuthController, authRoutes } from '../identity/auth.controller';
import { AuthService } from '../identity/auth.service';
import { CredentialEncryptionService } from '../identity/credential-encryption.service';
import type { RefreshSession } from '../identity/entities/refresh-session.entity';
import type { StudentProfile } from '../identity/entities/student-profile.entity';
import type { UserAccount } from '../identity/entities/user-account.entity';
import { MeController, PublicProfilesController, meRoutes, publicProfilesRoutes } from '../identity/me.controller';
import { RoleRequestsController, roleRequestsRoutes } from '../identity/role-requests.controller';
import { ChallengesController, challengesRoutes } from '../learning/challenges.controller';
import { CurriculumAdminController, curriculumAdminRoutes } from '../learning/curriculum-admin.controller';
import type { CourseModule } from '../learning/entities/course-module.entity';
import type { LessonCompletion } from '../learning/entities/lesson-completion.entity';
import type { LessonVersion } from '../learning/entities/lesson-version.entity';
import type { Lesson } from '../learning/entities/lesson.entity';
import {
  AdminLessonSubmissionsController, ApprovedLessonFileController, TeacherLessonSubmissionsController,
  adminLessonSubmissionsRoutes, approvedLessonFileRoutes, teacherLessonSubmissionsRoutes,
} from '../learning/lesson-submissions.controller';
import { LessonSubmissionsService } from '../learning/lesson-submissions.service';
import { LearningService } from '../learning/learning.service';
import { LessonsController, lessonsRoutes } from '../learning/lessons.controller';
import { SupportChatController, supportChatRoutes } from '../learning/support-chat.controller';
import { createApiHandler } from './api';
import { route } from './route';

type Database = ReturnType<typeof createDataSource>;
const processState = globalThis as typeof globalThis & { codeitDatabase?: Promise<Database> };
const requireNode = createRequire(__filename);

async function openDatabase(config: ReturnType<typeof validateEnvironment>) {
  // TypeORM uses entity class names to validate relations. Load the same
  // unminified entities as the migration CLI in both Next.js entry points.
  const modulePath = resolve(/* turbopackIgnore: true */ process.cwd(), 'dist/create-data-source.js');
  const source = requireNode(modulePath) as { createDataSource: typeof createDataSource };
  return source.createDataSource(config).initialize();
}

function connectDatabase(config: ReturnType<typeof validateEnvironment>) {
  processState.codeitDatabase ??= openDatabase(config).catch((error: unknown) => {
    delete processState.codeitDatabase;
    throw error;
  });
  return processState.codeitDatabase;
}

async function initializeApi() {
  const config = validateEnvironment(process.env);
  const db = await connectDatabase(config);
  // Table names keep repository targets stable across independently bundled Next.js entry points.
  const auth = new AuthService(db, db.getRepository<UserAccount>('UserAccounts'), db.getRepository<RefreshSession>('RefreshSessions'), config);
  const credentialEncryption = new CredentialEncryptionService(config);
  const learning = new LearningService(
    db, db.getRepository<StudentProfile>('StudentProfiles'), db.getRepository<CourseModule>('CourseModules'), db.getRepository<Lesson>('Lessons'),
    db.getRepository<LessonVersion>('LessonVersions'), db.getRepository<LessonCompletion>('LessonCompletions'),
  );
  const submissions = new LessonSubmissionsService(db, config);
  return createApiHandler([
    route('GET', '/health', {}, () => ({ status: 'ok', service: 'codeit-api' })),
    ...authRoutes(new AuthController(auth, config, credentialEncryption)),
    ...meRoutes(new MeController(db)),
    ...publicProfilesRoutes(new PublicProfilesController(db)),
    ...roleRequestsRoutes(new RoleRequestsController(auth)),
    ...accountsRoutes(new AccountsController(auth)),
    ...adminDashboardRoutes(new AdminDashboardController(db)),
    ...lessonsRoutes(new LessonsController(learning)),
    ...curriculumAdminRoutes(new CurriculumAdminController(learning)),
    ...challengesRoutes(new ChallengesController(db, config)),
    ...teacherLessonSubmissionsRoutes(new TeacherLessonSubmissionsController(submissions)),
    ...adminLessonSubmissionsRoutes(new AdminLessonSubmissionsController(submissions)),
    ...approvedLessonFileRoutes(new ApprovedLessonFileController(submissions)),
    ...supportChatRoutes(new SupportChatController(config)),
    ...classroomsRoutes(new ClassroomsController(new ClassroomsService(db))),
    ...classroomLessonsRoutes(new ClassroomLessonsController(new ClassroomLessonsService(db, config))),
    ...classroomQuizzesRoutes(new ClassroomQuizzesController(new ClassroomQuizzesService(db))),
    ...leaderboardsRoutes(new LeaderboardsController(new LeaderboardsService(db))),
    ...dashboardRoutes(new DashboardService(db)),
    ...weeklyPracticeRoutes(db),
  ], auth, config);
}

let api: ReturnType<typeof initializeApi> | undefined;

export function getApiHandler() {
  api ??= initializeApi().catch((error: unknown) => {
    api = undefined;
    throw error;
  });
  return api;
}
