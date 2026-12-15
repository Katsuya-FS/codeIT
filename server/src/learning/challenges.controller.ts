import { taskRegistry } from './college-v1';
import { simulationConfig, checkLab } from './college-v1/labs';
import { route } from '../http/route';
import { BadRequestException, ForbiddenException, NotFoundException, ServiceUnavailableException } from '../http/errors';
import type { ServerEnvironment } from '../config/environment';
import { recordEarnedLevels } from '../gamification/level-titles';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { UserAccount } from '../identity/entities/user-account.entity';
import { reviewCode, type TutorAssessment } from './coding-tutor';
import { requestsAction } from './support-chat.controller';

export class ChallengesController {
  constructor(private readonly db: DataSource, private readonly config: ServerEnvironment) {}
  private runnerConfig() {
    const url = this.config.JAVA_RUNNER_URL; const token = this.config.JAVA_RUNNER_TOKEN;
    if (!url || !token) throw new ServiceUnavailableException('The local code interpreter is not configured.');
    return { url: url.replace(/\/$/, ''), token };
  }
  private async ensureRunnable(user: UserAccount, id: string, simulated=false) {
    const [profile] = await this.db.query('SELECT user_id FROM StudentProfiles WHERE user_id = ? LIMIT 1', [user.id]);
    if (!profile) throw new ForbiddenException('A learner profile is required.');
    const [challenge] = await this.db.query('SELECT id, language FROM CodingChallenges WHERE id = ? AND status = ?', [id, 'published']);
    if (!challenge) throw new NotFoundException('Challenge not found.');
    if (!!taskRegistry.get(challenge.id)?.lab !== simulated) throw new BadRequestException('Choose the correct activity workspace.');
    return challenge as { id: string; language: string };
  }
  async coach(user: UserAccount, id: string, body: { code?: string; terminalOutput?: string; conversation?: string; question?: string } | undefined) {
    const challenge = await this.ensureRunnable(user, id);
    if (typeof body?.code !== 'string' || !body.code.trim() || body.code.length > 50_000) throw new BadRequestException('Enter source code of 50,000 characters or fewer.');
    if (body.terminalOutput !== undefined && (typeof body.terminalOutput !== 'string' || body.terminalOutput.length > 10_000)) throw new BadRequestException('Keep terminal output under 10,000 characters.');
    if (body.conversation !== undefined && (typeof body.conversation !== 'string' || body.conversation.length > 8_000)) throw new BadRequestException('Keep conversation context under 8,000 characters.');
    if (body.question !== undefined && (typeof body.question !== 'string' || body.question.length > 1_000)) throw new BadRequestException('Keep your question under 1,000 characters.');
    const question = body.question?.trim();
    const asksForSolution = /\b(?:full|complete|entire|exact|final|finished|working|correct) (?:code|solution|answer|program)\b|\b(?:solve|finish|implement|complete|do)\b.{0,25}\b(?:for me|this challenge|the challenge|my program)\b|^(?:(?:can|could|would) you )?(?:please )?(?:give|show|send|write|provide|tell)\b.{0,45}\b(?:the|your|a) (?:solution|answer|program)\b/i;
    if (question && (requestsAction(question) || asksForSolution.test(question))) {
      return { answer: 'I can review your code and offer hints for this challenge. Ask about a step you are working on or a part of your code you want to improve.', assessment: null, rubric: [] };
    }
    if (!this.config.GEMINI_API_KEY) throw new ServiceUnavailableException('Coding Tutor is temporarily unavailable. Please try again.');
    const [details] = await this.db.query('SELECT title, statement, sample_input AS sampleInput FROM CodingChallenges WHERE id = ? AND status = ?', [id, 'published']);
    if (!details) throw new NotFoundException('Challenge not found.');

    let assessment: TutorAssessment = { status: 'unavailable', passed: 0, total: 0 };
    let executionFailed = false;
    const cases = await this.db.query('SELECT input_data AS input, expected_output AS expected FROM ChallengeTestCases WHERE challenge_id = ? ORDER BY is_sample DESC', [id]);
    if (cases.length) {
      try {
        const { url, token } = this.runnerConfig();
        const response = await fetch(url + '/evaluate', {
          method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
          body: JSON.stringify({ language: challenge.language, code: body.code, customInput: String(details.sampleInput ?? ''), cases }),
          signal: AbortSignal.timeout(12_000),
        });
        const result = await response.json() as { checks?: unknown[]; error?: unknown; sampleError?: string };
        if (response.ok && !result.error && Array.isArray(result.checks) && result.checks.length === cases.length && result.checks.every(check => typeof check === 'boolean')) {
          executionFailed = Boolean(result.sampleError);
          const passed = result.checks.filter(Boolean).length;
          assessment = { status: passed === cases.length ? 'passed' : 'failed', passed, total: cases.length };
        } else if (response.ok && typeof result.error === 'string' && result.error) {
          executionFailed = true;
          assessment = { status: 'failed', passed: 0, total: cases.length };
        }
      } catch { /* The tutor can still review code quality when the evaluator is unavailable. */ }
    }
    return reviewCode(this.config, {
      title: String(details.title), statement: String(details.statement).slice(0, 5000), language: challenge.language,
      code: body.code, question, conversation: body.conversation,
    }, assessment, executionFailed);
  }
  async run(user: UserAccount, id: string, body: { code?: string; input?: string }) {
    const challenge = await this.ensureRunnable(user, id);
    if (typeof body.code !== 'string' || body.code.length > 50_000) throw new BadRequestException('Provide source code under 50,000 characters.');
    if (typeof body.input !== 'string' || body.input.length > 10_000) throw new BadRequestException('Provide standard input under 10,000 characters.');
    const { url, token } = this.runnerConfig();
    const [sample] = await this.db.query("SELECT sample_input AS input, sample_output AS expected FROM CodingChallenges WHERE id = ?", [id]);
    try {
      const response = await fetch(`${url}/run`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ language: challenge.language, code: body.code, input: body.input }), signal: AbortSignal.timeout(12_000),
      });
      const result = await response.json() as { output?: string; error?: string };
      if (!response.ok || result.error) return { status: 'error', message: result.error ?? 'The interpreter rejected the request.', output: '' };
      const output = result.output ?? '';
      const normalize = (value: string) => value.replace(/\r\n/g, '\n').trimEnd();
      return { status: 'ran', output, sample: sample && body.input === sample.input
        ? { ...sample, actual: output, passed: normalize(output) === normalize(sample.expected) } : undefined };
    } catch {
      throw new ServiceUnavailableException('The local code interpreter could not be reached. Restart the app with npm run dev.');
    }
  }
  async startInteractiveSession(user: UserAccount, id: string, body: { code?: string }) {
    const challenge = await this.ensureRunnable(user, id);
    if (typeof body.code !== 'string' || body.code.length > 50_000) throw new BadRequestException('Provide source code under 50,000 characters.');
    const { url, token } = this.runnerConfig();
    try {
      const response = await fetch(`${url}/sessions`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ ownerId: user.id, language: challenge.language, code: body.code }), signal: AbortSignal.timeout(12_000) });
      const result = await response.json() as { sessionId?: string; message?: string; error?: string };
      if (!response.ok || !result.sessionId) throw new Error(result.message ?? result.error ?? 'Could not start an interactive session.');
      return { sessionId: result.sessionId };
    } catch (error) {
      if (error instanceof Error && error.message !== 'fetch failed') throw new BadRequestException(error.message);
      throw new ServiceUnavailableException('The local code interpreter could not be reached. Restart the app with npm run dev.');
    }
  }
  async interactiveEvents(user: UserAccount, sessionId: string, cursor = '0') {
    const { url, token } = this.runnerConfig();
    try {
      const response = await fetch(`${url}/sessions/${encodeURIComponent(sessionId)}/events?ownerId=${encodeURIComponent(user.id)}&cursor=${encodeURIComponent(cursor)}`, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(5_000) });
      const result = await response.json() as { events?: unknown[]; finished?: boolean; message?: string };
      if (!response.ok) throw new NotFoundException(result.message ?? 'Interactive session not found.');
      return result;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException('The local code interpreter could not be reached.');
    }
  }
  async interactiveInput(user: UserAccount, sessionId: string, body: { input?: string }) {
    if (typeof body.input !== 'string' || body.input.length > 1000) throw new BadRequestException('Enter input under 1,000 characters.');
    const { url, token } = this.runnerConfig();
    try {
      const response = await fetch(`${url}/sessions/${encodeURIComponent(sessionId)}/input?ownerId=${encodeURIComponent(user.id)}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ input: body.input }), signal: AbortSignal.timeout(5_000) });
      const result = await response.json() as { accepted?: boolean; message?: string };
      if (!response.ok) throw new BadRequestException(result.message ?? 'The program is not waiting for input.');
      return result;
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      throw new ServiceUnavailableException('The local code interpreter could not be reached.');
    }
  }
  async endInteractiveSession(user: UserAccount, sessionId: string) {
    const { url, token } = this.runnerConfig();
    try {
      await fetch(`${url}/sessions/${encodeURIComponent(sessionId)}?ownerId=${encodeURIComponent(user.id)}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(5_000) });
      return { ended: true };
    } catch { throw new ServiceUnavailableException('The local code interpreter could not be reached.'); }
  }
  async list(user: UserAccount, language = 'java') {
    if (!['java', 'python', 'csharp', 'all'].includes(language)) throw new BadRequestException('Choose Java, Python, C#, or all languages.');
    const challenges = await this.db.query(`SELECT challenge.id, challenge.language, challenge.title, challenge.statement, challenge.difficulty,
      challenge.starter_code AS starterCode, challenge.sample_input AS sampleInput,
      challenge.sample_output AS sampleOutput, challenge.sequence,
      IF(completion.id IS NULL, 0, 1) AS completed
      FROM CodingChallenges challenge
      LEFT JOIN StudentChallengeCompletions completion ON completion.challenge_id = challenge.id AND completion.student_user_id = ?
      WHERE challenge.status = ? AND (? = 'all' OR challenge.language = ?) ORDER BY challenge.language, challenge.sequence`, [user.id, 'published', language, language]);
    return challenges.map((challenge: { id: string; completed: number | string | boolean }) => ({
      ...challenge,
      ...taskRegistry.get(challenge.id)?.meta,
      hint: taskRegistry.get(challenge.id)?.hint,
      details: taskRegistry.get(challenge.id)?.details,
      completed: Number(challenge.completed) === 1,
    }));
  }
  private award(user:UserAccount,id:string) {
    return this.db.transaction(async (manager) => {
        await manager.query(
          'INSERT IGNORE INTO `StudentChallengeCompletions` (`id`,`student_user_id`,`challenge_id`) VALUES (?,?,?)',
          [randomUUID(), user.id, id],
        );
        const pointsInsert = await manager.query(
          'INSERT IGNORE INTO `PointLedgerEntries` (`id`,`student_user_id`,`source_type`,`source_id`,`points_delta`) VALUES (?,?,?,?,5)',
          [randomUUID(), user.id, 'challenge', id],
        ) as { affectedRows?: number };
        if (pointsInsert.affectedRows) await recordEarnedLevels(manager, user.id);
        return Number(pointsInsert.affectedRows ?? 0) === 1 ? 5 : 0;
      });
  }
  async simulation(user:UserAccount,id:string,mode:'preview'|'run'|'submit',body?:unknown){
    const [row]=await this.db.query("SELECT id FROM CodingChallenges WHERE id=? AND status='published'",[id]);
    const lab=row&&taskRegistry.get(row.id)?.lab;
    if(!lab)throw new NotFoundException('Simulation unavailable.');
    if(mode==='preview')return simulationConfig(lab);
    await this.ensureRunnable(user,row.id,true);
    const report=checkLab(lab,body,mode==='submit');
    const pointsAwarded=report.completed?await this.award(user,row.id):0;
    return {...report,pointsAwarded};
  }
  async submit(user: UserAccount, id: string, body: { code?: string; input?: string }) {
    const challenge = await this.ensureRunnable(user, id);
    if (typeof body.code !== 'string' || body.code.length > 50_000) throw new BadRequestException('Provide source code under 50,000 characters.');
    if (typeof body.input !== 'string' || body.input.length > 10_000) throw new BadRequestException('Provide standard input under 10,000 characters.');
    const { url, token } = this.runnerConfig();
    const cases = await this.db.query<{ input: string; expected: string; sample: number }[]>(
      'SELECT input_data AS input, expected_output AS expected, is_sample AS sample FROM ChallengeTestCases WHERE challenge_id = ? ORDER BY is_sample DESC, id', [id]);
    const sample = cases.find(test => test.sample);
    if (!sample) throw new ServiceUnavailableException('No grading example is available yet.');
    let result: { output?: string; checks?: boolean[]; error?: string; sampleError?: string };
    try {
      const response = await fetch(url + '/evaluate', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify({ language: challenge.language, code: body.code, customInput: sample.input, cases }), signal: AbortSignal.timeout(12_000),
      });
      if (!response.ok) throw Error();
      result = await response.json();
    } catch {
      throw new ServiceUnavailableException('The learning interpreter is unavailable. Please try again.');
    }
    const total = cases.length;
    const checks = result.error ? cases.map(() => false) : result.checks;
    if (!Array.isArray(checks) || checks.length !== total || !checks.every(check => typeof check === 'boolean'))
      throw new ServiceUnavailableException('The interpreter returned an incomplete result. Please retry.');
    const passed = checks.filter(Boolean).length;
    const report = {
      passed, total, output: result.output ?? '', correctness: Number((100 * passed / total).toFixed(2)),
      sample: { input: sample.input, expected: sample.expected, actual: result.output ?? '', passed: checks[cases.indexOf(sample)] },
      hidden: { passed: cases.filter((item,i) => !item.sample && checks[i]).length, total: cases.filter(item => !item.sample).length },
    };
    const error = result.error || result.sampleError;
    if (error) return { ...report, status: 'error', message: error, completed: false, pointsAwarded: 0 };
    const completed = passed === total;
    if (completed) {
      const award = await this.award(user,id);
      return { ...report, status: 'passed', completed: true, pointsAwarded: award,
        message: award ? 'All checks passed. You earned 5 points!' : 'All checks passed. This challenge was already completed.' };
    }
    return { ...report, status: 'failed', completed: false, pointsAwarded: 0, message: `${passed} of ${total} checks passed.` };
  }
}

export const challengesRoutes = (controller: ChallengesController) => [
  route('GET','/challenges/:id/simulation',{auth:true},({user,param})=>controller.simulation(user(),param('id'),'preview')),
  route('POST','/challenges/:id/simulation/run',{auth:true,limit:30},({user,param,body})=>controller.simulation(user(),param('id'),'run',body())),
  route('POST','/challenges/:id/simulation/submissions',{auth:true,limit:10},({user,param,body})=>controller.simulation(user(),param('id'),'submit',body())),
  route('POST', '/challenges/:id/coach', { auth: true, limit: 10, headers: { 'Cache-Control': 'private, no-store' } }, ({ user, param, body }) => controller.coach(user(), param('id'), body())),
  route('POST', '/challenges/:id/run', { auth: true, limit: 30 }, ({ user, param, body }) => controller.run(user(), param('id'), body())),
  route('POST', '/challenges/:id/interactive-sessions', { auth: true, limit: 10 }, ({ user, param, body }) => controller.startInteractiveSession(user(), param('id'), body())),
  route('GET', '/challenges/interactive-sessions/:sessionId/events', { auth: true }, ({ user, param, query }) => controller.interactiveEvents(user(), param('sessionId'), query('cursor'))),
  route('POST', '/challenges/interactive-sessions/:sessionId/input', { auth: true, limit: 60 }, ({ user, param, body }) => controller.interactiveInput(user(), param('sessionId'), body())),
  route('DELETE', '/challenges/interactive-sessions/:sessionId', { auth: true }, ({ user, param }) => controller.endInteractiveSession(user(), param('sessionId'))),
  route('GET', '/challenges', { auth: true }, ({ user, query }) => controller.list(user(), query('language'))),
  route('POST', '/challenges/:id/submissions', { auth: true, limit: 10 }, ({ user, param, body }) => controller.submit(user(), param('id'), body())),
];
