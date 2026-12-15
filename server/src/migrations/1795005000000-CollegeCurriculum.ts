import { MigrationInterface, QueryRunner } from 'typeorm';
import { chapters } from '../learning/college-v1/topics';
import { collegeLessons } from '../learning/college-v1/lessons';
import { collegeTasks } from '../learning/college-v1';
import { contentId } from '../learning/fundamentals-v1/challenges';
import { recordEarnedLevels } from '../gamification/level-titles';

export class CollegeCurriculum1795005000000 implements MigrationInterface {
  async up(q: QueryRunner) {
    if (!(await q.hasColumn('StudentProfiles', 'college_bonus'))) {
      await q.query('ALTER TABLE StudentProfiles ADD COLUMN college_bonus BOOLEAN NOT NULL DEFAULT FALSE');
    }
    await q.query(`UPDATE StudentProfiles p CROSS JOIN (
      SELECT COUNT(DISTINCT l.id) AS available FROM Lessons l JOIN CourseModules m ON l.module_id=m.id
      JOIN LessonVersions v ON v.lesson_id=l.id WHERE l.status='published' AND v.status='published' AND m.status='published'
    ) c SET p.college_bonus=1 WHERE c.available>0 AND c.available<=(
      SELECT COUNT(DISTINCT v.lesson_id) FROM LessonCompletions lc JOIN LessonVersions v ON v.id=lc.lesson_version_id
      WHERE lc.student_user_id=p.user_id)`);
    await recordEarnedLevels(q);
    const [last] = await q.query('SELECT MAX(sequence) AS seq FROM CourseModules');
    for (const [i, m] of chapters.entries()) {
      await q.query("INSERT INTO CourseModules (id,title,sequence,status) VALUES (?,?,?,'published')", [
        m.id,
        m.title,
        Number(last.seq) + i + 1,
      ]);
    }
    const positions = new Map<string, number>();
    for (const row of await q.query('SELECT language,MAX(sequence) AS seq FROM CodingChallenges GROUP BY language'))
      positions.set(row.language, Number(row.seq));
    for (const u of collegeLessons) {
      await q.query("INSERT INTO Lessons (id,module_id,title,sequence,status) VALUES (?,?,?,?,'published')", [
        u.id,
        u.moduleId,
        u.details.title,
        u.sequence,
      ]);
      await q.query(
        "INSERT INTO LessonVersions (id,lesson_id,version_number,content,status,published_at) VALUES (?,?,1,?,'published',CURRENT_TIMESTAMP(3))",
        [u.versionId, u.id, u.content],
      );
    }
    for (const t of collegeTasks) {
      const position = (positions.get(t.language) ?? 15) + 1;
      positions.set(t.language, position);
      await q.query(
        `INSERT INTO CodingChallenges (id,language,sequence,title,statement,difficulty,starter_code,sample_input,sample_output,status)
          VALUES (?,?,?,?,?,?,?,?,?,'published')`,
        [t.id, t.language, position, t.title, t.statement, t.difficulty, t.starterCode, t.sample.input, t.sample.expected],
      );
      if (!t.lab)
        for (const [i, test] of [t.sample, ...t.hidden].entries()) {
          await q.query(
            'INSERT INTO ChallengeTestCases (id,challenge_id,input_data,expected_output,is_sample) VALUES (?,?,?,?,?)',
            [contentId(t.language, 5, t.sequence * 100 + i), t.id, test.input, test.expected, i === 0],
          );
        }
    }
  }
  async down(): Promise<void> {
    throw Error('Restore the pre-upgrade backup to preserve linked completions and assignments.');
  }
}
