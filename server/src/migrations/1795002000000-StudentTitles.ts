import { MigrationInterface, QueryRunner } from 'typeorm';

export class StudentTitles1795002000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner) {
    await queryRunner.query(`ALTER TABLE StudentProfiles
      ADD COLUMN equipped_title_id VARCHAR(40) NULL,
      ADD COLUMN highest_earned_level INT UNSIGNED NOT NULL DEFAULT 1`);
    await queryRunner.query(`UPDATE StudentProfiles profile
    CROSS JOIN (
      SELECT COUNT(DISTINCT lesson.id) AS available FROM Lessons lesson
      JOIN CourseModules m ON m.id = lesson.module_id AND m.status = 'published'
      JOIN LessonVersions v ON v.lesson_id = lesson.id AND v.status = 'published'
      WHERE lesson.status = 'published'
    ) curriculum
    SET profile.highest_earned_level = GREATEST(profile.highest_earned_level,
      1 + FLOOR((SELECT COALESCE(SUM(points_delta), 0) FROM PointLedgerEntries
        WHERE student_user_id = profile.user_id) / 100)
      + IF(curriculum.available > 0 AND curriculum.available <= (
          SELECT COUNT(DISTINCT version.lesson_id) FROM LessonCompletions completion
          JOIN LessonVersions version ON version.id = completion.lesson_version_id
          WHERE completion.student_user_id = profile.user_id
        ), 1, 0))`);
  }

  async down(queryRunner: QueryRunner) {
    await queryRunner.query('ALTER TABLE StudentProfiles DROP COLUMN equipped_title_id, DROP COLUMN highest_earned_level');
  }
}
