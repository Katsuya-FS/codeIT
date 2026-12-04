import { MigrationInterface, QueryRunner } from 'typeorm';

export class SubmissionOwners1795001000000 implements MigrationInterface {
  async up(db: QueryRunner) {
    await db.query('ALTER TABLE TeacherLessonSubmissions DROP FOREIGN KEY FK_TeacherLessonSubmissions_teacher, ADD CONSTRAINT FK_LessonSubmissions_owner FOREIGN KEY (teacher_user_id) REFERENCES UserAccounts(id) ON DELETE RESTRICT ON UPDATE CASCADE');
  }

  async down(db: QueryRunner) {
    await db.query('ALTER TABLE TeacherLessonSubmissions DROP FOREIGN KEY FK_LessonSubmissions_owner, ADD CONSTRAINT FK_TeacherLessonSubmissions_teacher FOREIGN KEY (teacher_user_id) REFERENCES TeacherProfiles(user_id) ON DELETE RESTRICT ON UPDATE CASCADE');
  }
}
