const test = require('node:test');
const assert = require('node:assert/strict');
const { createServer } = require('node:http');
const { createApiHandler } = require('../src/http/api');
const { practiceWeek, readWeeklyPractice, weeklyPracticeRoutes, weeklyPracticeTotals } = require('../src/gamification/weekly-practice');

const secondsDay = 86400;
const dayIndex = date => Date.parse(date) / (secondsDay * 1000);

test('school week is Monday through Sunday in Manila across UTC and year boundaries', () => {
  const before = practiceWeek(new Date('2026-12-06T15:59:59.999Z'));
  const after = practiceWeek(new Date('2026-12-06T16:00:00.000Z'));
  assert.deepEqual([before.startsOn, before.endsOn], ['2026-11-30', '2026-12-06']);
  assert.deepEqual([after.startsOn, after.endsOn], ['2026-12-07', '2026-12-13']);
  assert.equal(before.endSeconds, after.startSeconds);
  assert.equal(new Date(after.endSeconds * 1000).toISOString(), '2026-12-13T16:00:00.000Z');
  assert.equal(practiceWeek(new Date('2027-01-01T02:00:00Z')).startsOn, '2026-12-28');
});

test('weekly progress exposes distinct activity dates and reflects the week boundary', async () => {
  const db = {
    async query(sql, params) {
      if (sql.includes('StudentProfiles')) return [{ hasProfile: 1 }];
      if (sql.includes('SELECT DISTINCT')) {
        assert.match(sql, /MIN\(a\.completed_at\)/);
        assert.match(sql, /FROM StudentChallengeCompletions/);
        assert.match(sql, /FROM ClassroomQuizAttempts a WHERE a.submitted_at IS NOT NULL/);
        assert.deepEqual(params.slice(0, 3), ['learner', 'learner', 'learner']);
        const week = practiceWeek(new Date('2026-12-06T15:59:59.999Z'));
        return params[3] === week.startSeconds ? ['2026-11-30', '2026-12-02', '2026-12-06'].map(date => ({ day: String(dayIndex(date)) })) : [];
      }
      return [
        { kind: 'lesson', languageHint: 'General introduction' },
        { kind: 'lesson', languageHint: 'C# Foundations' },
        { kind: 'challenge', languageHint: 'java' },
      ];
    },
  };
  const before = await readWeeklyPractice(db, 'learner', new Date('2026-12-06T15:59:59.999Z'));
  assert.deepEqual(before.practiceDays, ['2026-11-30', '2026-12-02', '2026-12-06']);
  assert.equal(before.milestoneEarned, true);
  assert.equal(before.targetDays, 3);
  assert.equal(before.lastLanguage, 'csharp');
  const after = await readWeeklyPractice(db, 'learner', new Date('2026-12-06T16:00:00.000Z'));
  assert.deepEqual(after.practiceDays, []);
  assert.equal(after.milestoneEarned, false);
  assert.equal(after.lastLanguage, 'csharp');
});

test('only signed-in Students may read their own weekly practice', async t => {
  const db = {
    async query(sql, params) {
      assert.equal(params[0], 'signed-in-student');
      return sql.includes('StudentProfiles') ? [{ hasProfile: 1 }] : [];
    },
  };
  const api = createApiHandler(weeklyPracticeRoutes(db), {
    authenticate: async token => ({ id: 'signed-in-student', roleName: token }),
  }, { FRONTEND_ORIGIN: 'http://localhost:5173', TRUST_PROXY_HOPS: 0 });
  const server = createServer(api);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => { server.closeAllConnections(); return new Promise(resolve => server.close(resolve)); });

  const url = `http://127.0.0.1:${server.address().port}/api/v1/me/weekly-practice?userId=other-student`;
  assert.equal((await fetch(url)).status, 401);
  for (const role of ['Teacher', 'Admin', 'Super Admin']) {
    assert.equal((await fetch(url, { headers: { Authorization: `Bearer ${role}` } })).status, 403);
  }
  const response = await fetch(url, { headers: { Authorization: 'Bearer Student' } });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
  assert.equal((await response.json()).lastLanguage, null);
});

test('the operator report includes second-day return and goal rates, with no rate for an empty cohort', async () => {
  const week = practiceWeek(new Date('2026-12-08T03:00:00Z'));
  const result = await weeklyPracticeTotals({ query: async () => [{ active: '3', returned: '2', reachedGoal: '1' }] }, week);
  assert.deepEqual(result, {
    weekStarting: '2026-12-07',
    activeStudents: 3,
    studentsReturningForAnotherDay: 2,
    returnRate: 66.7,
    studentsReachingGoal: 1,
    goalRate: 33.3,
  });
  const empty = await weeklyPracticeTotals({ query: async () => [{ active: '0', returned: '0', reachedGoal: '0' }] }, week);
  assert.equal(empty.returnRate, null);
  assert.equal(empty.goalRate, null);
});
