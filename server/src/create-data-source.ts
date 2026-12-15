import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { CollegeCurriculum1795005000000 } from './migrations/1795005000000-CollegeCurriculum';
import { FeaturedBadges1795004000000 } from './migrations/1795004000000-FeaturedBadges';
import { ProgrammingFundamentals1795003000000 } from './migrations/1795003000000-ProgrammingFundamentals';
import { StudentTitles1795002000000 } from './migrations/1795002000000-StudentTitles';
import { SubmissionOwners1795001000000 } from './migrations/1795001000000-SubmissionOwners';
import { Role } from './identity/entities/role.entity';
import { UserAccount } from './identity/entities/user-account.entity';
import { StudentProfile } from './identity/entities/student-profile.entity';
import { RefreshSession } from './identity/entities/refresh-session.entity';
import { TeacherProfile } from './identity/entities/teacher-profile.entity';
import { RoleChangeRequest } from './identity/entities/role-change-request.entity';
import { CourseModule } from './learning/entities/course-module.entity';
import { Lesson } from './learning/entities/lesson.entity';
import { LessonVersion } from './learning/entities/lesson-version.entity';
import { LessonCompletion } from './learning/entities/lesson-completion.entity';
import { InitialIdentity1763400000000 } from './migrations/1763400000000-InitialIdentity';
import { TeacherApproval1794960000000 } from './migrations/1794960000000-TeacherApproval';
import { Curriculum1794961000000 } from './migrations/1794961000000-Curriculum';
import { StarterCurriculum1794962000000 } from './migrations/1794962000000-StarterCurriculum';
import { SampleLearningAndChallenges1794963000000 } from './migrations/1794963000000-SampleLearningAndChallenges';
import { HiddenChallengeCases1794964000000 } from './migrations/1794964000000-HiddenChallengeCases';
import { StudentPointsAndChallengeProgress1794965000000 } from './migrations/1794965000000-StudentPointsAndChallengeProgress';
import { Classrooms1794966000000 } from './migrations/1794966000000-Classrooms';
import { TeacherLessonSubmissions1794967000000 } from './migrations/1794967000000-TeacherLessonSubmissions';
import { UserProfiles1794968000000 } from './migrations/1794968000000-UserProfiles';
import { ClassroomLessonPosts1794969000000 } from './migrations/1794969000000-ClassroomLessonPosts';
import { ClassroomQuizzes1794970000000 } from './migrations/1794970000000-ClassroomQuizzes';
import { MultilingualChallenges1794971000000 } from './migrations/1794971000000-MultilingualChallenges';
import { PythonAndCSharpLessons1794972000000 } from './migrations/1794972000000-PythonAndCSharpLessons';
import { AdminAndSuperAdmin1795000000000 } from './migrations/1795000000000-AdminAndSuperAdmin';
import type { ServerEnvironment } from './config/environment';

export function createDataSource(env: ServerEnvironment) {
  return new DataSource({
    type: 'mysql', host: env.DB_HOST, port: env.DB_PORT, username: env.DB_USERNAME,
    password: env.DB_PASSWORD, database: env.DB_DATABASE,
    entities: [Role, UserAccount, StudentProfile, TeacherProfile, RoleChangeRequest, RefreshSession, CourseModule, Lesson, LessonVersion, LessonCompletion],
    migrations: [InitialIdentity1763400000000, TeacherApproval1794960000000, Curriculum1794961000000, StarterCurriculum1794962000000, SampleLearningAndChallenges1794963000000, HiddenChallengeCases1794964000000, StudentPointsAndChallengeProgress1794965000000, Classrooms1794966000000, TeacherLessonSubmissions1794967000000, UserProfiles1794968000000, ClassroomLessonPosts1794969000000, ClassroomQuizzes1794970000000, MultilingualChallenges1794971000000, PythonAndCSharpLessons1794972000000, AdminAndSuperAdmin1795000000000, SubmissionOwners1795001000000, StudentTitles1795002000000, ProgrammingFundamentals1795003000000, FeaturedBadges1795004000000, CollegeCurriculum1795005000000], synchronize: false, migrationsRun: false,
    charset: 'utf8mb4', timezone: 'Z', extra: { connectionLimit: 10 },
  });
}
