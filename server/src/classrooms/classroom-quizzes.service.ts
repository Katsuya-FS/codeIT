import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '../http/errors';
import { recordEarnedLevels } from '../gamification/level-titles';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { UserAccount } from '../identity/entities/user-account.entity';

type QuizQuestionInput = { prompt?: string; choices?: { text?: string; correct?: boolean }[] };
type QuizInput = { title?: string; description?: string; dueAt?: string | null; timeLimitMinutes?: number | null; questions?: QuizQuestionInput[] };

export class ClassroomQuizzesService {
  constructor(private readonly db: DataSource) {}

  async create(teacher: UserAccount, classroomId: string, body: QuizInput) {
    const quiz = this.validate(body);
    await this.requireOwnedClassroom(teacher.id, classroomId);
    const id = randomUUID();
    await this.db.transaction(async (manager) => {
      await manager.query('INSERT INTO ClassroomQuizzes (id,classroom_id,created_by_user_id,title,description,due_at,time_limit_minutes) VALUES (?,?,?,?,?,?,?)', [id, classroomId, teacher.id, quiz.title, quiz.description, quiz.dueAt, quiz.timeLimitMinutes]);
      await this.writeQuestions(manager, id, quiz.questions);
    });
    return { id, classroomId, title: quiz.title, description: quiz.description, dueAt: quiz.dueAt, timeLimitMinutes: quiz.timeLimitMinutes, questionCount: quiz.questions.length, createdAt: new Date() };
  }

  async update(teacher: UserAccount, classroomId: string, quizId: string, body: QuizInput) {
    const quiz = this.validate(body);
    await this.requireOwnedClassroom(teacher.id, classroomId);
    await this.db.transaction(async (manager) => {
      const [existing] = await manager.query('SELECT id FROM ClassroomQuizzes WHERE id = ? AND classroom_id = ? FOR UPDATE', [quizId, classroomId]);
      if (!existing) throw new NotFoundException('Quiz not found.');
      const [attempt] = await manager.query('SELECT id FROM ClassroomQuizAttempts WHERE quiz_id = ? LIMIT 1 FOR UPDATE', [quizId]);
      if (attempt) throw new ConflictException('This quiz can no longer be edited because a student has started an attempt.');
      await manager.query('UPDATE ClassroomQuizzes SET title = ?, description = ?, due_at = ?, time_limit_minutes = ? WHERE id = ?', [quiz.title, quiz.description, quiz.dueAt, quiz.timeLimitMinutes, quizId]);
      await manager.query('DELETE FROM ClassroomQuizQuestions WHERE quiz_id = ?', [quizId]);
      await this.writeQuestions(manager, quizId, quiz.questions);
    });
    return { id: quizId, classroomId, title: quiz.title, description: quiz.description, dueAt: quiz.dueAt, timeLimitMinutes: quiz.timeLimitMinutes, questionCount: quiz.questions.length };
  }

  async listTeacher(teacher: UserAccount, classroomId: string) {
    await this.requireOwnedClassroom(teacher.id, classroomId);
    const quizzes = await this.db.query(`SELECT quiz.id, quiz.title, quiz.description, quiz.due_at AS dueAt, quiz.time_limit_minutes AS timeLimitMinutes,
      quiz.created_at AS createdAt, (SELECT COUNT(*) FROM ClassroomQuizQuestions question WHERE question.quiz_id = quiz.id) AS questionCount,
      (SELECT COUNT(*) FROM ClassroomQuizAttempts attempt WHERE attempt.quiz_id = quiz.id AND attempt.submitted_at IS NOT NULL) AS submissionCount,
      (SELECT COUNT(*) FROM ClassroomQuizAttempts attempt WHERE attempt.quiz_id = quiz.id) AS attemptCount
      FROM ClassroomQuizzes quiz
      WHERE quiz.classroom_id = ? ORDER BY quiz.created_at DESC`, [classroomId]);
    return quizzes;
  }

  async getTeacherQuiz(teacher: UserAccount, classroomId: string, quizId: string) {
    await this.requireOwnedClassroom(teacher.id, classroomId);
    const [quiz] = await this.db.query('SELECT id, title, description, due_at AS dueAt, time_limit_minutes AS timeLimitMinutes FROM ClassroomQuizzes WHERE id = ? AND classroom_id = ?', [quizId, classroomId]);
    if (!quiz) throw new NotFoundException('Quiz not found.');
    const rows = await this.db.query(`SELECT question.id, question.position, question.prompt, choice.choice_text AS text, choice.is_correct AS correct
      FROM ClassroomQuizQuestions question INNER JOIN ClassroomQuizChoices choice ON choice.question_id = question.id
      WHERE question.quiz_id = ? ORDER BY question.position, choice.position`, [quizId]);
    const grouped = new Map<string, { prompt: string; choices: { text: string; correct: boolean }[] }>();
    for (const row of rows) {
      let question = grouped.get(row.id);
      if (!question) { question = { prompt: row.prompt, choices: [] }; grouped.set(row.id, question); }
      question.choices.push({ text: row.text, correct: Boolean(row.correct) });
    }
    return { ...quiz, questions: [...grouped.values()] };
  }

  async listStudent(student: UserAccount, classroomId: string) {
    await this.requireMembership(student.id, classroomId);
    return this.db.query(`SELECT quiz.id, quiz.title, quiz.description, quiz.due_at AS dueAt, quiz.time_limit_minutes AS timeLimitMinutes,
      quiz.created_at AS createdAt, (SELECT COUNT(*) FROM ClassroomQuizQuestions question WHERE question.quiz_id = quiz.id) AS questionCount,
      attempt.id AS attemptId, attempt.started_at AS startedAt, attempt.submitted_at AS submittedAt,
      attempt.score_percent AS scorePercent, attempt.correct_count AS correctCount, attempt.question_count AS answeredQuestionCount
      FROM ClassroomQuizzes quiz LEFT JOIN ClassroomQuizAttempts attempt ON attempt.quiz_id = quiz.id AND attempt.student_user_id = ?
      WHERE quiz.classroom_id = ? ORDER BY quiz.created_at DESC`, [student.id, classroomId]);
  }

  async startOrResume(student: UserAccount, classroomId: string, quizId: string) {
    await this.requireMembership(student.id, classroomId);
    const [quiz] = await this.db.query('SELECT id, title, description, due_at AS dueAt, time_limit_minutes AS timeLimitMinutes FROM ClassroomQuizzes WHERE id = ? AND classroom_id = ?', [quizId, classroomId]);
    if (!quiz) throw new NotFoundException('Quiz not found.');
    let [attempt] = await this.db.query('SELECT id, started_at AS startedAt, submitted_at AS submittedAt, score_percent AS scorePercent, correct_count AS correctCount, question_count AS questionCount FROM ClassroomQuizAttempts WHERE quiz_id = ? AND student_user_id = ?', [quizId, student.id]);
    if (!attempt) {
      if (quiz.dueAt && new Date(quiz.dueAt).getTime() <= Date.now()) throw new ConflictException('The due date has passed. This quiz is closed.');
      try {
        await this.db.query('INSERT INTO ClassroomQuizAttempts (id,quiz_id,student_user_id) VALUES (?,?,?)', [randomUUID(), quizId, student.id]);
      } catch (error) { if (!this.isDuplicate(error)) throw error; }
      [attempt] = await this.db.query('SELECT id, started_at AS startedAt, submitted_at AS submittedAt, score_percent AS scorePercent, correct_count AS correctCount, question_count AS questionCount FROM ClassroomQuizAttempts WHERE quiz_id = ? AND student_user_id = ?', [quizId, student.id]);
    }
    if (!attempt.submittedAt && this.isExpired(attempt.startedAt, quiz)) {
      await this.finalize(student.id, quizId, attempt.id);
      [attempt] = await this.db.query('SELECT id, started_at AS startedAt, submitted_at AS submittedAt, score_percent AS scorePercent, correct_count AS correctCount, question_count AS questionCount FROM ClassroomQuizAttempts WHERE quiz_id = ? AND student_user_id = ?', [quizId, student.id]);
    }
    const questions = await this.db.query(`SELECT question.id, question.position, question.prompt, choice.id AS choiceId, choice.position AS choicePosition, choice.choice_text AS choiceText
      FROM ClassroomQuizQuestions question INNER JOIN ClassroomQuizChoices choice ON choice.question_id = question.id
      WHERE question.quiz_id = ? ORDER BY question.position, choice.position`, [quizId]);
    const answers = await this.db.query('SELECT question_id AS questionId, choice_id AS choiceId FROM ClassroomQuizResponses WHERE attempt_id = ?', [attempt.id]);
    const answerMap = new Map(answers.map((answer: { questionId: string; choiceId: string }) => [answer.questionId, answer.choiceId]));
    const grouped = new Map<string, { id: string; position: number; prompt: string; choices: { id: string; text: string }[] }>();
    for (const row of questions) {
      let q = grouped.get(row.id);
      if (!q) { q = { id: row.id, position: Number(row.position), prompt: row.prompt, choices: [] }; grouped.set(row.id, q); }
      q.choices.push({ id: row.choiceId, text: row.choiceText });
    }
    const expiresAt = quiz.timeLimitMinutes ? new Date(new Date(attempt.startedAt).getTime() + Number(quiz.timeLimitMinutes) * 60_000).toISOString() : null;
    return { attemptId: attempt.id, title: quiz.title, description: quiz.description, startedAt: attempt.startedAt, submittedAt: attempt.submittedAt, scorePercent: attempt.scorePercent, correctCount: attempt.correctCount, questionCount: attempt.questionCount, dueAt: quiz.dueAt, expiresAt, questions: [...grouped.values()].map((question) => ({ ...question, selectedChoiceId: answerMap.get(question.id) ?? null })) };
  }

  async saveAnswer(student: UserAccount, classroomId: string, quizId: string, body: { questionId?: string; choiceId?: string }) {
    await this.requireMembership(student.id, classroomId);
    if (!body.questionId || !body.choiceId) throw new BadRequestException('Choose an answer for this question.');
    return this.db.transaction(async (manager) => {
      const [attempt] = await manager.query('SELECT id, started_at AS startedAt, submitted_at AS submittedAt FROM ClassroomQuizAttempts WHERE quiz_id = ? AND student_user_id = ? FOR UPDATE', [quizId, student.id]);
      if (!attempt) throw new NotFoundException('Start this quiz before saving answers.');
      const [quiz] = await manager.query('SELECT due_at AS dueAt, time_limit_minutes AS timeLimitMinutes FROM ClassroomQuizzes WHERE id = ? AND classroom_id = ?', [quizId, classroomId]);
      if (!quiz) throw new NotFoundException('Quiz not found.');
      if (attempt.submittedAt) throw new ConflictException('This quiz attempt has already been submitted.');
      if (this.isExpired(attempt.startedAt, quiz)) {
        const result = await this.finalizeIn(manager, student.id, quizId, attempt.id);
        return { expired: true, result };
      }
      const [choice] = await manager.query('SELECT choice.id FROM ClassroomQuizChoices choice INNER JOIN ClassroomQuizQuestions question ON question.id = choice.question_id WHERE choice.id = ? AND question.id = ? AND question.quiz_id = ?', [body.choiceId, body.questionId, quizId]);
      if (!choice) throw new BadRequestException('That answer does not belong to this question.');
      await manager.query(`INSERT INTO ClassroomQuizResponses (id,attempt_id,question_id,choice_id) VALUES (?,?,?,?)
        ON DUPLICATE KEY UPDATE choice_id = VALUES(choice_id)`, [randomUUID(), attempt.id, body.questionId, body.choiceId]);
      return { saved: true };
    });
  }

  async submit(student: UserAccount, classroomId: string, quizId: string) {
    await this.requireMembership(student.id, classroomId);
    const [attempt] = await this.db.query('SELECT id FROM ClassroomQuizAttempts WHERE quiz_id = ? AND student_user_id = ?', [quizId, student.id]);
    if (!attempt) throw new NotFoundException('Start this quiz before submitting.');
    return this.db.transaction((manager) => this.finalizeIn(manager, student.id, quizId, attempt.id));
  }

  async results(teacher: UserAccount, classroomId: string, quizId: string) {
    await this.requireOwnedClassroom(teacher.id, classroomId);
    const [quiz] = await this.db.query('SELECT id, title FROM ClassroomQuizzes WHERE id = ? AND classroom_id = ?', [quizId, classroomId]);
    if (!quiz) throw new NotFoundException('Quiz not found.');
    await this.finalizeExpiredForQuiz(quizId);
    const rows = await this.db.query(`SELECT attempt.id, user.id AS studentId, user.display_name AS displayName,
      attempt.score_percent AS scorePercent, attempt.correct_count AS correctCount, attempt.question_count AS questionCount,
      attempt.submitted_at AS submittedAt FROM ClassroomQuizAttempts attempt
      INNER JOIN UserAccounts user ON user.id = attempt.student_user_id WHERE attempt.quiz_id = ? AND attempt.submitted_at IS NOT NULL ORDER BY attempt.submitted_at`, [quizId]);
    return { quiz, results: rows };
  }

  private async finalizeExpiredForQuiz(quizId: string) {
    const attempts = await this.db.query(`SELECT attempt.id, attempt.student_user_id AS studentId, attempt.started_at AS startedAt,
      quiz.due_at AS dueAt, quiz.time_limit_minutes AS timeLimitMinutes FROM ClassroomQuizAttempts attempt
      INNER JOIN ClassroomQuizzes quiz ON quiz.id = attempt.quiz_id WHERE attempt.quiz_id = ? AND attempt.submitted_at IS NULL`, [quizId]);
    for (const attempt of attempts) if (this.isExpired(attempt.startedAt, attempt)) await this.db.transaction((manager) => this.finalizeIn(manager, attempt.studentId, quizId, attempt.id));
  }

  private async finalize(studentId: string, quizId: string, attemptId: string) {
    return this.db.transaction((manager) => this.finalizeIn(manager, studentId, quizId, attemptId));
  }

  private async finalizeIn(manager: { query: (sql: string, parameters?: unknown[]) => Promise<any> }, studentId: string, quizId: string, attemptId: string) {
    const [attempt] = await manager.query('SELECT id, submitted_at AS submittedAt, score_percent AS scorePercent, correct_count AS correctCount, question_count AS questionCount, started_at AS startedAt FROM ClassroomQuizAttempts WHERE id = ? AND quiz_id = ? AND student_user_id = ? FOR UPDATE', [attemptId, quizId, studentId]);
    if (!attempt) throw new NotFoundException('Quiz attempt not found.');
    if (attempt.submittedAt) return { submitted: true, scorePercent: Number(attempt.scorePercent), correctCount: Number(attempt.correctCount), questionCount: Number(attempt.questionCount), pointsAwarded: 0 };
    const [quiz] = await manager.query('SELECT due_at AS dueAt, time_limit_minutes AS timeLimitMinutes FROM ClassroomQuizzes WHERE id = ?', [quizId]);
    if (!quiz) throw new NotFoundException('Quiz not found.');
    const [counts] = await manager.query(`SELECT COUNT(*) AS questionCount, SUM(CASE WHEN choice.is_correct = 1 THEN 1 ELSE 0 END) AS correctCount
      FROM ClassroomQuizQuestions question LEFT JOIN ClassroomQuizResponses response ON response.question_id = question.id AND response.attempt_id = ?
      LEFT JOIN ClassroomQuizChoices choice ON choice.id = response.choice_id WHERE question.quiz_id = ?`, [attemptId, quizId]);
    const questionCount = Number(counts.questionCount ?? 0); const correctCount = Number(counts.correctCount ?? 0);
    if (!questionCount) throw new ConflictException('This quiz has no questions.');
    const scorePercent = Math.round(correctCount / questionCount * 100);
    await manager.query('UPDATE ClassroomQuizAttempts SET submitted_at = CURRENT_TIMESTAMP(3), correct_count = ?, question_count = ?, score_percent = ? WHERE id = ?', [correctCount, questionCount, scorePercent, attemptId]);
    const reward = await manager.query('INSERT IGNORE INTO PointLedgerEntries (id,student_user_id,source_type,source_id,points_delta) VALUES (?,?,?,?,5)', [randomUUID(), studentId, 'quiz', quizId]);
    if (reward.affectedRows) await recordEarnedLevels(manager, studentId);
    return { submitted: true, scorePercent, correctCount, questionCount, pointsAwarded: Number(reward.affectedRows ?? 0) === 1 ? 5 : 0 };
  }

  private async writeQuestions(manager: { query: (sql: string, parameters?: unknown[]) => Promise<any> }, quizId: string, questions: { prompt: string; choices: { text: string; correct: boolean }[] }[]) {
    for (const [index, question] of questions.entries()) {
      const questionId = randomUUID();
      await manager.query('INSERT INTO ClassroomQuizQuestions (id,quiz_id,position,prompt) VALUES (?,?,?,?)', [questionId, quizId, index + 1, question.prompt]);
      for (const [choiceIndex, choice] of question.choices.entries()) await manager.query('INSERT INTO ClassroomQuizChoices (id,question_id,position,choice_text,is_correct) VALUES (?,?,?,?,?)', [randomUUID(), questionId, choiceIndex + 1, choice.text, choice.correct ? 1 : 0]);
    }
  }

  private validate(body: QuizInput) {
    const title = body.title?.trim() ?? ''; const description = body.description?.trim() || null;
    if (title.length < 2 || title.length > 180) throw new BadRequestException('Quiz title must be between 2 and 180 characters.');
    if (description && description.length > 1000) throw new BadRequestException('Quiz description must be at most 1,000 characters.');
    if (!Array.isArray(body.questions) || body.questions.length < 1 || body.questions.length > 50) throw new BadRequestException('A quiz must contain between 1 and 50 questions.');
    const questions = body.questions.map((question) => {
      const prompt = question.prompt?.trim() ?? ''; const choices = question.choices;
      if (prompt.length < 2 || prompt.length > 1000) throw new BadRequestException('Each question must be between 2 and 1,000 characters.');
      if (!Array.isArray(choices) || choices.length < 2 || choices.length > 6) throw new BadRequestException('Each question must have 2 to 6 answer choices.');
      const normalized = choices.map((choice) => ({ text: choice.text?.trim() ?? '', correct: choice.correct === true }));
      if (normalized.some((choice) => !choice.text || choice.text.length > 500) || normalized.filter((choice) => choice.correct).length !== 1) throw new BadRequestException('Each question needs 2 to 6 valid choices and exactly one correct answer.');
      return { prompt, choices: normalized };
    });
    let dueAt: Date | null = null;
    if (body.dueAt) { dueAt = new Date(body.dueAt); if (Number.isNaN(dueAt.getTime()) || dueAt.getTime() <= Date.now()) throw new BadRequestException('Quiz due date must be a valid future date.'); }
    const timeLimitMinutes = body.timeLimitMinutes ?? null;
    if (timeLimitMinutes !== null && (!Number.isInteger(timeLimitMinutes) || timeLimitMinutes < 1 || timeLimitMinutes > 180)) throw new BadRequestException('Quiz time limit must be between 1 and 180 minutes.');
    return { title, description, dueAt, timeLimitMinutes, questions };
  }

  private isExpired(startedAt: string | Date, quiz: { dueAt?: string | Date | null; timeLimitMinutes?: number | null }) {
    const now = Date.now();
    if (quiz.dueAt && new Date(quiz.dueAt).getTime() <= now) return true;
    return Boolean(quiz.timeLimitMinutes && new Date(startedAt).getTime() + Number(quiz.timeLimitMinutes) * 60_000 <= now);
  }

  private async requireOwnedClassroom(teacherId: string, classroomId: string) {
    const [classroom] = await this.db.query("SELECT id FROM Classrooms WHERE id = ? AND teacher_user_id = ? AND status = 'active'", [classroomId, teacherId]);
    if (!classroom) throw new NotFoundException('Classroom not found.');
  }
  private async requireMembership(studentId: string, classroomId: string) {
    const [membership] = await this.db.query("SELECT membership.id FROM ClassroomMemberships membership INNER JOIN Classrooms classroom ON classroom.id = membership.classroom_id WHERE membership.classroom_id = ? AND membership.student_user_id = ? AND membership.status = 'active' AND classroom.status = 'active'", [classroomId, studentId]);
    if (!membership) throw new ForbiddenException('Active classroom membership is required.');
  }
  private isDuplicate(error: unknown) { return typeof error === 'object' && error !== null && 'code' in error && (error as { code: string }).code === 'ER_DUP_ENTRY'; }
}
