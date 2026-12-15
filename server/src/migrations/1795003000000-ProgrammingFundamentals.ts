import { MigrationInterface, QueryRunner } from 'typeorm';
import { challenges, contentId, languages, names } from '../learning/fundamentals-v1/challenges';
import { lessons } from '../learning/fundamentals-v1/lessons';
import { recordEarnedLevels } from '../gamification/level-titles';

export class ProgrammingFundamentals1795003000000 implements MigrationInterface {
  async up(q: QueryRunner) {
    // Capture the completion bonus before expanding the published catalog.
    await recordEarnedLevels(q, undefined, true);
    const [last] = await q.query('SELECT MAX(sequence) AS lastSequence FROM CourseModules');
    for (const [index, language] of languages.entries()) {
      const module = lessons.find(item => item.language === language)!;
      await q.query("INSERT INTO CourseModules (id,title,sequence,status) VALUES (?,?,?,'published')",
        [module.moduleId, module.moduleTitle, Number(last.lastSequence) + index + 1]);
    }
    for (const unit of lessons) {
      const existing = unit.sequence <= 6;
      if (existing) {
        const versions = await q.query('SELECT id, version_number FROM LessonVersions WHERE lesson_id = ?', [unit.id]);
        // Never publish over an instructor revision or a pending draft.
        if (versions.length !== 1 || versions[0].version_number !== 1) continue;
      } else {
        await q.query("INSERT INTO Lessons (id,module_id,title,sequence,status) VALUES (?,?,?,?,'published')",
          [unit.id, unit.moduleId, unit.details.title, unit.sequence]);
      }
      await q.query(`INSERT INTO LessonVersions (id,lesson_id,version_number,content,status,published_at)
        VALUES (?,?,?,?,'published',CURRENT_TIMESTAMP(3))`, [unit.versionId, unit.id, existing ? 2 : 1, unit.content]);
    }

    for (const task of challenges) {
      const values = [task.title, task.statement, task.difficulty, task.starterCode, task.sample.input, task.sample.expected];
      if (task.sequence <= 5) {
        const [original] = await q.query('SELECT title FROM CodingChallenges WHERE id=? AND language=? AND sequence=?',
          [task.id, task.language, task.sequence]);
        const expectedTitle = task.sequence === 1 ? 'Hello, ' + names[task.language] + '!' : task.title;
        if (original?.title.toLowerCase() !== expectedTitle.toLowerCase()) throw Error('Review customized challenge before upgrading ' + task.id);
        await q.query(`UPDATE CodingChallenges SET title=?,statement=?,difficulty=?,starter_code=?,sample_input=?,sample_output=?
          WHERE id=?`, [...values, task.id]);
        // Only replace original seed fixtures. Keep the challenge and all its foreign keys.
        await q.query(`DELETE FROM ChallengeTestCases WHERE challenge_id=? AND
          (id LIKE 'ea1f1a2a-2145-4a6e-a101-%' OR id LIKE '1b420001-51e8-4b7c-9e02-%')`, [task.id]);
      } else {
        await q.query(`INSERT INTO CodingChallenges (id,language,sequence,title,statement,difficulty,starter_code,sample_input,sample_output,status)
          VALUES (?,?,?,?,?,?,?,?,?,'published')`, [task.id, task.language, task.sequence, ...values]);
      }
      for (const [index, test] of [task.sample, ...task.hidden].entries()) {
        await q.query('INSERT INTO ChallengeTestCases (id,challenge_id,input_data,expected_output,is_sample) VALUES (?,?,?,?,?)',
          [contentId(task.language, 5, task.sequence * 100 + index), task.id, test.input, test.expected, index === 0]);
      }
    }
  }

  async down(): Promise<void> {
    throw Error('Published courses may have student completions and classroom assignments. Restore the pre-upgrade backup or issue a new content revision.');
  }
}
