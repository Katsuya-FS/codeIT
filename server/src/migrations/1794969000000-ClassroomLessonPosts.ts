import { MigrationInterface, QueryRunner } from 'typeorm';

export class ClassroomLessonPosts1794969000000 implements MigrationInterface {
  name = 'ClassroomLessonPosts1794969000000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE \`ClassroomLessonPosts\` (
      \`id\` char(36) NOT NULL,
      \`classroom_id\` char(36) NOT NULL,
      \`teacher_user_id\` char(36) NOT NULL,
      \`title\` varchar(180) NOT NULL,
      \`description\` text NOT NULL,
      \`stored_file_name\` varchar(80) NOT NULL,
      \`original_file_name\` varchar(255) NOT NULL,
      \`file_size\` int unsigned NOT NULL,
      \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      PRIMARY KEY (\`id\`), UNIQUE KEY \`UQ_ClassroomLessonPosts_file\` (\`stored_file_name\`),
      KEY \`IDX_ClassroomLessonPosts_classroom_created\` (\`classroom_id\`,\`created_at\`),
      CONSTRAINT \`FK_ClassroomLessonPosts_classroom\` FOREIGN KEY (\`classroom_id\`) REFERENCES \`Classrooms\` (\`id\`) ON DELETE RESTRICT ON UPDATE CASCADE,
      CONSTRAINT \`FK_ClassroomLessonPosts_teacher\` FOREIGN KEY (\`teacher_user_id\`) REFERENCES \`TeacherProfiles\` (\`user_id\`) ON DELETE RESTRICT ON UPDATE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`);
  }

  async down(q: QueryRunner): Promise<void> { await q.query('DROP TABLE `ClassroomLessonPosts`'); }
}
