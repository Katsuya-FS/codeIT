import { MigrationInterface, QueryRunner } from 'typeorm';

export class ClassroomQuizzes1794970000000 implements MigrationInterface {
  name = 'ClassroomQuizzes1794970000000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE \`ClassroomQuizzes\` (
      \`id\` char(36) NOT NULL, \`classroom_id\` char(36) NOT NULL, \`created_by_user_id\` char(36) NOT NULL,
      \`title\` varchar(180) NOT NULL, \`description\` varchar(1000) NULL, \`due_at\` datetime(3) NULL,
      \`time_limit_minutes\` smallint unsigned NULL, \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      \`updated_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      PRIMARY KEY (\`id\`), KEY \`IDX_ClassroomQuizzes_class\` (\`classroom_id\`,\`created_at\`),
      CONSTRAINT \`FK_ClassroomQuizzes_classroom\` FOREIGN KEY (\`classroom_id\`) REFERENCES \`Classrooms\` (\`id\`) ON DELETE RESTRICT ON UPDATE CASCADE,
      CONSTRAINT \`FK_ClassroomQuizzes_creator\` FOREIGN KEY (\`created_by_user_id\`) REFERENCES \`UserAccounts\` (\`id\`) ON DELETE RESTRICT ON UPDATE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`);
    await q.query(`CREATE TABLE \`ClassroomQuizQuestions\` (
      \`id\` char(36) NOT NULL, \`quiz_id\` char(36) NOT NULL, \`position\` smallint unsigned NOT NULL,
      \`prompt\` varchar(1000) NOT NULL, PRIMARY KEY (\`id\`), UNIQUE KEY \`UQ_ClassroomQuizQuestions_position\` (\`quiz_id\`,\`position\`),
      CONSTRAINT \`FK_ClassroomQuizQuestions_quiz\` FOREIGN KEY (\`quiz_id\`) REFERENCES \`ClassroomQuizzes\` (\`id\`) ON DELETE CASCADE ON UPDATE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`);
    await q.query(`CREATE TABLE \`ClassroomQuizChoices\` (
      \`id\` char(36) NOT NULL, \`question_id\` char(36) NOT NULL, \`position\` smallint unsigned NOT NULL,
      \`choice_text\` varchar(500) NOT NULL, \`is_correct\` tinyint(1) NOT NULL DEFAULT 0,
      PRIMARY KEY (\`id\`), UNIQUE KEY \`UQ_ClassroomQuizChoices_position\` (\`question_id\`,\`position\`),
      CONSTRAINT \`FK_ClassroomQuizChoices_question\` FOREIGN KEY (\`question_id\`) REFERENCES \`ClassroomQuizQuestions\` (\`id\`) ON DELETE CASCADE ON UPDATE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`);
    await q.query(`CREATE TABLE \`ClassroomQuizAttempts\` (
      \`id\` char(36) NOT NULL, \`quiz_id\` char(36) NOT NULL, \`student_user_id\` char(36) NOT NULL,
      \`started_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), \`submitted_at\` datetime(3) NULL,
      \`correct_count\` smallint unsigned NULL, \`question_count\` smallint unsigned NULL, \`score_percent\` tinyint unsigned NULL,
      PRIMARY KEY (\`id\`), UNIQUE KEY \`UQ_ClassroomQuizAttempts_student_quiz\` (\`quiz_id\`,\`student_user_id\`),
      CONSTRAINT \`FK_ClassroomQuizAttempts_quiz\` FOREIGN KEY (\`quiz_id\`) REFERENCES \`ClassroomQuizzes\` (\`id\`) ON DELETE RESTRICT ON UPDATE CASCADE,
      CONSTRAINT \`FK_ClassroomQuizAttempts_student\` FOREIGN KEY (\`student_user_id\`) REFERENCES \`StudentProfiles\` (\`user_id\`) ON DELETE RESTRICT ON UPDATE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`);
    await q.query(`CREATE TABLE \`ClassroomQuizResponses\` (
      \`id\` char(36) NOT NULL, \`attempt_id\` char(36) NOT NULL, \`question_id\` char(36) NOT NULL,
      \`choice_id\` char(36) NOT NULL, \`updated_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      PRIMARY KEY (\`id\`), UNIQUE KEY \`UQ_ClassroomQuizResponses_attempt_question\` (\`attempt_id\`,\`question_id\`),
      CONSTRAINT \`FK_ClassroomQuizResponses_attempt\` FOREIGN KEY (\`attempt_id\`) REFERENCES \`ClassroomQuizAttempts\` (\`id\`) ON DELETE CASCADE ON UPDATE CASCADE,
      CONSTRAINT \`FK_ClassroomQuizResponses_question\` FOREIGN KEY (\`question_id\`) REFERENCES \`ClassroomQuizQuestions\` (\`id\`) ON DELETE RESTRICT ON UPDATE CASCADE,
      CONSTRAINT \`FK_ClassroomQuizResponses_choice\` FOREIGN KEY (\`choice_id\`) REFERENCES \`ClassroomQuizChoices\` (\`id\`) ON DELETE RESTRICT ON UPDATE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query('DROP TABLE `ClassroomQuizResponses`');
    await q.query('DROP TABLE `ClassroomQuizAttempts`');
    await q.query('DROP TABLE `ClassroomQuizChoices`');
    await q.query('DROP TABLE `ClassroomQuizQuestions`');
    await q.query('DROP TABLE `ClassroomQuizzes`');
  }
}
