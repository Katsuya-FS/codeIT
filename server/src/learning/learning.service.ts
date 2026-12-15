import { registry, byVersion, moduleInfo, lessonInfo, taskRegistry } from './college-v1';
import { badgeMilestones } from '../gamification/badges';
import { publishedLessonCount, studentSummary } from './student-summary';
import { courseModuleLanguage } from './course-language';
import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '../http/errors';
import { recordEarnedLevels } from '../gamification/level-titles';
import { randomUUID } from 'node:crypto';
import { DataSource, DeepPartial, ObjectLiteral, Repository } from 'typeorm';
import type { StudentProfile } from '../identity/entities/student-profile.entity';
import { CreateLessonDto } from './dto/create-lesson.dto';
import { CreateModuleDto } from './dto/create-module.dto';
import { CreateVersionDto } from './dto/create-version.dto';
import type { CourseModule } from './entities/course-module.entity';
import type { Lesson } from './entities/lesson.entity';
import type { LessonCompletion } from './entities/lesson-completion.entity';
import type { LessonVersion } from './entities/lesson-version.entity';

export class LearningService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly students: Repository<StudentProfile>,
    private readonly modules: Repository<CourseModule>,
    private readonly lessons: Repository<Lesson>,
    private readonly versions: Repository<LessonVersion>,
    private readonly completions: Repository<LessonCompletion>,
  ) {}

  async listModules() {
    const modules = await this.modules.createQueryBuilder('module').leftJoinAndSelect('module.lessons', 'lesson', 'lesson.status = :published', { published: 'published' })
      .leftJoinAndSelect('lesson.versions', 'version', 'version.status = :versionStatus', { versionStatus: 'published' })
      .where('module.status = :moduleStatus', { moduleStatus: 'published' })
      .orderBy('module.sequence', 'ASC').addOrderBy('lesson.sequence', 'ASC').addOrderBy('version.versionNumber', 'DESC').getMany();
    const published = await this.dataSource.query<{ id: string; title: string; sequence: number; language: string }[]>(
      "SELECT id,title,sequence,language FROM CodingChallenges WHERE status='published' ORDER BY sequence");

    return modules.map((module) => ({
      id: module.id, title: module.title, sequence: module.sequence,
      language: courseModuleLanguage(module.title), ...moduleInfo(module.id,module.title),
      lessons: module.lessons.map(lesson => {
        const currentVersion = this.latestPublished(lesson.versions);
        const unit = currentVersion && byVersion.get(currentVersion.id);
        return { id: lesson.id, ...lessonInfo(currentVersion?.id ?? ''), title: unit?.details.title ?? lesson.title, sequence: lesson.sequence, currentVersion,
          exercises: unit ? published.filter(task => unit.exercises.includes(task.id)).map(t=>({...t,...taskRegistry.get(t.id)?.meta})) : [] };
      }),
    }));
  }

  async getLesson(userId: string, lessonId: string) {
    const lesson = await this.lessons.createQueryBuilder('lesson').innerJoinAndSelect('lesson.module', 'module')
      .leftJoinAndSelect('lesson.versions', 'version', 'version.status = :status', { status: 'published' })
      .where('lesson.id = :lessonId AND lesson.status = :lessonStatus AND module.status = :moduleStatus', { lessonId, lessonStatus: 'published', moduleStatus: 'published' })
      .orderBy('version.versionNumber', 'DESC').getOne();
    if (!lesson) throw new NotFoundException('Lesson not found.');
    const version = this.latestPublished(lesson.versions, true);
    if (!version) throw new NotFoundException('Lesson not found.');
    const candidate = byVersion.get(version.id);
    const unit = candidate?.id === lessonId ? candidate : undefined;
    const exercises = unit ? await this.dataSource.query(
      "SELECT id,title,language,difficulty,sequence FROM CodingChallenges WHERE status='published' AND id IN (?) ORDER BY sequence",
      [unit.exercises]) : [];
    const [attachment] = await this.dataSource.query(`SELECT original_file_name AS fileName FROM \`TeacherLessonSubmissions\`
      WHERE published_lesson_id = ? AND status = 'approved' LIMIT 1`, [lesson.id]);
    const following=unit?registry.filter(u=>u.language===unit.language&&u.sequence>unit.sequence).sort((a,b)=>a.sequence-b.sequence).map(u=>u.id):[];
    const [nextLesson] = unit&&!following.length?[]:await this.dataSource.query(`SELECT next_lesson.id, next_lesson.title FROM \`Lessons\` next_lesson
      INNER JOIN \`CourseModules\` next_module ON next_module.id = next_lesson.module_id
      WHERE next_lesson.status = 'published' AND next_module.status = 'published'
        AND EXISTS (SELECT 1 FROM \`LessonVersions\` next_version WHERE next_version.lesson_id = next_lesson.id AND next_version.status = 'published')
        ${unit ? 'AND next_lesson.id IN (?) ORDER BY FIELD(next_lesson.id,?)' :
          'AND (next_module.sequence > ? OR (next_module.sequence = ? AND next_lesson.sequence > ?)) ORDER BY next_module.sequence ASC, next_lesson.sequence ASC'}
        LIMIT 1`,unit?[following,following]:[lesson.module.sequence, lesson.module.sequence, lesson.sequence]);
    return {
      id: lesson.id, title: lesson.title, module: { id: lesson.module.id, title: lesson.module.title }, version,
      guide: unit ? {
        ...unit.details, exercises: exercises.map((t:{id:string})=>({...t,...taskRegistry.get(t.id)?.meta})),
      } : undefined,
      attachment: attachment ? { fileName: attachment.fileName, url: `/lessons/${lesson.id}/file` } : null,
      nextLesson: nextLesson ? { id: nextLesson.id, title: nextLesson.title } : null,
    };
  }

  async completeLesson(userId: string, lessonId: string, versionId: string) {
    await this.requireStudent(userId);
    const version = await this.versions.createQueryBuilder('version').innerJoinAndSelect('version.lesson', 'lesson')
      .innerJoinAndSelect('lesson.module', 'module')
      .where('version.id = :versionId AND lesson.id = :lessonId AND version.status = :published AND lesson.status = :published AND module.status = :published', { versionId, lessonId, published: 'published' }).getOne();
    if (!version) throw new BadRequestException('The selected lesson version is not published.');
    return this.dataSource.transaction(async (manager) => {
      const insert = await manager.query(
        'INSERT IGNORE INTO `LessonCompletions` (`id`,`student_user_id`,`lesson_version_id`) VALUES (?,?,?)',
        [randomUUID(), userId, versionId],
      ) as { affectedRows?: number };
      const completion = await manager.getRepository<LessonCompletion>('LessonCompletions').findOneByOrFail({ studentUserId: userId, lessonVersionId: versionId });
      const reward = await manager.query(
        'INSERT IGNORE INTO `PointLedgerEntries` (`id`,`student_user_id`,`source_type`,`source_id`,`points_delta`) VALUES (?,?,?,?,5)',
        [randomUUID(), userId, 'lesson', lessonId],
      ) as { affectedRows?: number };
      if (insert.affectedRows || reward.affectedRows) await recordEarnedLevels(manager, userId);
      return {
        id: completion.id, lessonVersionId: versionId, completedAt: completion.completedAt,
        alreadyCompleted: Number(insert.affectedRows ?? 0) === 0,
        pointsAwarded: Number(reward.affectedRows ?? 0) === 1 ? 5 : 0,
      };
    });
  }

  async getProgress(userId: string) {
    await this.requireStudent(userId);
    const rows = await this.completions.find({ where: { studentUserId: userId }, relations: { lessonVersion: { lesson: { module: true } } }, order: { completedAt: 'DESC' } });
    const summary = await studentSummary(this.dataSource, userId);
    const [availableChallenges] = await this.dataSource.query("SELECT COUNT(*) AS total FROM `CodingChallenges` WHERE status = 'published'");
    const challenges = await this.dataSource.query('SELECT challenge.id, challenge.title, challenge.language, completion.completed_at AS completedAt FROM `StudentChallengeCompletions` completion INNER JOIN `CodingChallenges` challenge ON challenge.id = completion.challenge_id WHERE completion.student_user_id = ? ORDER BY completion.completed_at DESC', [userId]);
    const { currentLevelExp } = summary;
    const solved=new Set(challenges.map((t:{id:string})=>t.id));
    const read=new Set(rows.map(row=>row.lessonVersion.lesson.id));
    const projects=challenges.flatMap((t:{id:string})=>{
      const meta=taskRegistry.get(t.id)?.meta;
      return meta?.project?[{...t,...meta}]:[];
    });
    const published = await this.dataSource.query<{moduleId:string;lessonId:string;versionId:string}[]>(`
      SELECT m.id AS moduleId,l.id AS lessonId,v.id AS versionId FROM CourseModules m JOIN Lessons l ON m.id=l.module_id
      JOIN LessonVersions v ON v.lesson_id=l.id WHERE m.status='published' AND l.status='published' AND v.status='published'
      AND v.version_number=(SELECT MAX(version_number) FROM LessonVersions WHERE lesson_id=l.id AND status='published')`);
    const liveTasks=await this.dataSource.query<{id:string}[]>("SELECT id FROM CodingChallenges WHERE status='published'");
    const available=new Set(liveTasks.map(t=>t.id));
    const moduleProgress=[...new Set(published.map(p=>p.moduleId))].map(moduleId=>{
      const items=published.filter(p=>p.moduleId===moduleId);
      const ids=new Set(items.flatMap(p=>byVersion.get(p.versionId)?.exercises??[]).filter(id=>available.has(id)));
      return {moduleId,lessons:items.length,completedLessons:items.filter(p=>read.has(p.lessonId)).length,
        activities:ids.size,completedActivities:[...ids].filter(id=>solved.has(id)).length};
    });
    return {
      completedLessons: rows.map((row) => ({ lessonId: row.lessonVersion.lesson.id, lessonTitle: row.lessonVersion.lesson.title, language: courseModuleLanguage(row.lessonVersion.lesson.module.title), moduleTitle: row.lessonVersion.lesson.module.title, version: row.lessonVersion.versionNumber, completedAt: row.completedAt })),
      milestones: badgeMilestones(rows.map(row => row.lessonVersion.lesson.id), challenges.map((row: { id: string }) => row.id)),
      completedChallenges: challenges, projects, moduleProgress,
      ...summary, availableChallengeCount: Number(availableChallenges.total), nextLevelExp: 100, expToNextLevel: 100 - currentLevelExp,
      levelProgressPercent: currentLevelExp,
    };
  }

  async createModule(dto: CreateModuleDto) {
    return this.saveContent(this.modules, { id: randomUUID(), title: dto.title.trim(), sequence: dto.sequence, status: 'draft' });
  }
  async createLesson(moduleId: string, dto: CreateLessonDto) {
    if (!await this.modules.findOneBy({ id: moduleId })) throw new NotFoundException('Course module not found.');
    return this.saveContent(this.lessons, { id: randomUUID(), moduleId, title: dto.title.trim(), sequence: dto.sequence, status: 'draft' });
  }
  async createVersion(lessonId: string, dto: CreateVersionDto) {
    const lesson = await this.lessons.findOneBy({ id: lessonId });
    if (!lesson) throw new NotFoundException('Lesson not found.');
    const versionNumber = (await this.versions.maximum('versionNumber', { lessonId }) ?? 0) + 1;
    return this.versions.save({ id: randomUUID(), lessonId, versionNumber, content: dto.content, status: 'draft', publishedAt: null });
  }
  async publishVersion(versionId: string) {
    return this.dataSource.transaction(async (manager) => {
      const version = await manager.getRepository<LessonVersion>('LessonVersions').createQueryBuilder('version').setLock('pessimistic_write').where('version.id = :versionId', { versionId }).getOne();
      if (!version) throw new NotFoundException('Lesson version not found.');
      version.status = 'published'; version.publishedAt = new Date();
      const lesson = await manager.getRepository<Lesson>('Lessons').findOneByOrFail({ id: version.lessonId });
      const firstLesson = lesson.status !== 'published' && await publishedLessonCount(manager) === 0;
      lesson.status = 'published';
      await manager.getRepository<Lesson>('Lessons').save(lesson);
      await manager.getRepository<LessonVersion>('LessonVersions').save(version);
      if (firstLesson) await recordEarnedLevels(manager);
      return { id: version.id, lessonId: lesson.id, versionNumber: version.versionNumber, status: version.status, publishedAt: version.publishedAt };
    });
  }
  async unpublishLesson(lessonId: string) {
    const lesson = await this.lessons.findOneBy({ id: lessonId });
    if (!lesson) throw new NotFoundException('Lesson not found.');
    if (lesson.status !== 'published') throw new ConflictException('This lesson is already unpublished.');
    lesson.status = 'draft';
    await this.dataSource.transaction(async manager => {
      await manager.getRepository<Lesson>('Lessons').save(lesson);
      // A shorter curriculum can grant the completion bonus to existing learners.
      await recordEarnedLevels(manager);
    });
    return { id: lesson.id, status: lesson.status };
  }
  async republishLesson(lessonId: string) {
    return this.dataSource.transaction(async (manager) => {
      const [lesson] = await manager.query(`SELECT lesson.id, lesson.status, module.status AS moduleStatus
        FROM Lessons lesson INNER JOIN CourseModules module ON module.id = lesson.module_id
        WHERE lesson.id = ? FOR UPDATE`, [lessonId]);
      if (!lesson) throw new NotFoundException('Lesson not found.');
      if (lesson.status === 'published') throw new ConflictException('This lesson is already published.');
      if (lesson.moduleStatus !== 'published') throw new ConflictException('Publish the lesson module before republishing this lesson.');
      const [version] = await manager.query("SELECT id FROM LessonVersions WHERE lesson_id = ? AND status = 'published' LIMIT 1", [lessonId]);
      if (!version) throw new ConflictException('This lesson has no published version to restore.');
      await manager.query("UPDATE Lessons SET status = 'published' WHERE id = ?", [lessonId]);
      if (await publishedLessonCount(manager) === 1) await recordEarnedLevels(manager);
      return { id: lessonId, status: 'published' };
    });
  }
  async publishModule(moduleId: string) {
    const module = await this.modules.findOneBy({ id: moduleId });
    if (!module) throw new NotFoundException('Course module not found.');
    const count = await this.lessons.countBy({ moduleId, status: 'published' });
    if (!count) throw new BadRequestException('Publish at least one lesson before publishing the module.');
    module.status = 'published';
    await this.dataSource.transaction(async manager => {
      const firstModule = await publishedLessonCount(manager) === 0;
      await manager.getRepository<CourseModule>('CourseModules').save(module);
      if (firstModule) await recordEarnedLevels(manager);
    });
    return { id: module.id, status: module.status };
  }

  private async requireStudent(userId: string) {
    if (!await this.students.findOneBy({ userId })) throw new ForbiddenException('A learner profile is required.');
  }
  private latestPublished(versions: LessonVersion[], includeContent = false) {
    const version = versions.filter((item) => item.status === 'published').sort((a, b) => b.versionNumber - a.versionNumber)[0];
    if (!version) return null;
    return includeContent
      ? { id: version.id, versionNumber: version.versionNumber, content: version.content, publishedAt: version.publishedAt }
      : { id: version.id, versionNumber: version.versionNumber, publishedAt: version.publishedAt };
  }
  private async saveContent<T extends ObjectLiteral>(repository: Repository<T>, entity: DeepPartial<T>) {
    try { return await repository.save(repository.create(entity)); }
    catch (error) { if (this.isDuplicate(error)) throw new ConflictException('The sequence number is already in use.'); throw error; }
  }
  private isDuplicate(error: unknown) { return typeof error === 'object' && error !== null && 'code' in error && (error as { code: string }).code === 'ER_DUP_ENTRY'; }
}
