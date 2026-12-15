const test = require('node:test');
const assert = require('node:assert/strict');
const { createServer } = require('node:http');
const { createApiHandler } = require('../src/http/api');
const { MeController, meRoutes, PublicProfilesController, publicProfilesRoutes } = require('../src/identity/me.controller');
const { badgeMilestones } = require('../src/gamification/badges');
const { lessons } = require('../src/learning/fundamentals-v1/lessons');
const { challenges, languages } = require('../src/learning/fundamentals-v1/challenges');

const ids = (items, language) => items.filter(item => item.language === language).map(item => item.id);

test('each language awards seven independent badges at the existing thresholds', () => {
  for (const language of languages) {
    const units = ids(lessons, language);
    const tasks = ids(challenges, language);
    const earned = (l, c) => badgeMilestones(l, c)[language].earnedBadgeKeys;
    assert.deepEqual(earned(['custom'], []), []);
    assert.deepEqual(earned([units[0], units[0]], []), ['first-steps']);
    assert.deepEqual(earned(units.slice(0, 4), tasks.slice(0, 4)), ['first-steps', 'first-solution']);
    assert.deepEqual(earned(units.slice(0, 5), tasks.slice(0, 5)),
      ['first-steps', 'first-solution', 'knowledge-explorer', 'problem-solver']);
    assert.deepEqual(earned([], [tasks.at(-1)]), ['first-solution', 'project-builder']);
    assert.ok(!earned(units, tasks.slice(1)).includes('language-champion'));
    assert.ok(!earned(units.slice(1), tasks).includes('language-champion'));
    const complete = badgeMilestones(units, tasks);
    assert.deepEqual(complete[language].earnedBadgeKeys, ['first-steps', 'first-solution', 'knowledge-explorer',
      'problem-solver', 'fundamentals-scholar', 'project-builder', 'language-champion']);
    for (const other of languages.filter(l => l !== language)) assert.deepEqual(complete[other].earnedBadgeKeys, []);
  }
});

test('badge edits are private to the student and visitors see only the chosen badges in order', async t => {
  let saved = null;
  const rows = [...languages.map(language => ({ lessonId: ids(lessons, language)[0] })),
    { challengeId: ids(challenges, 'python')[0] }];
  const db = {
    transaction: fn => fn(db),
    async query(sql, params) {
      if (params?.length) assert.equal(params.at(-1), 'student');
      if (sql.includes('FROM UserAccounts')) return [{ id: 'student', role: 'Student', displayName: 'Ada' }];
      if (sql.includes('FOR UPDATE')) return [{ user_id: 'student' }];
      if (sql.startsWith('UPDATE StudentProfiles')) { saved = params[0]; return {}; }
      if (sql.includes('SELECT featured_badge_ids')) return [{ featured_badge_ids: saved }];
      if (sql.includes('UNION ALL')) {
        assert.deepEqual(params, ['student', 'student']);
        return rows;
      }
      if (sql.includes('GROUP BY completion')) return [];
      return [{ total: 0 }];
    },
  };
  const routes = [...meRoutes(new MeController(db)), ...publicProfilesRoutes(new PublicProfilesController(db))];
  const server = createServer(createApiHandler(routes, { authenticate: async roleName => ({ id: 'student', roleName }) },
    { FRONTEND_ORIGIN: 'http://localhost:5173', TRUST_PROXY_HOPS: 0 }));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => { server.closeAllConnections(); return new Promise(resolve => server.close(resolve)); });
  const request = (path, role = 'Student', body) => fetch(`http://127.0.0.1:${server.address().port}/api/v1${path}`, {
    method: body ? 'PATCH' : 'GET',
    headers: { 'Content-Type': 'application/json', ...(role ? { Authorization: 'Bearer ' + role } : {}) },
    body: JSON.stringify(body),
  });
  const patch = (badgeIds, role) => request('/me/badges', role, { badgeIds });
  const chosen = ['csharp:first-steps', 'java:first-steps', 'python:first-solution'];
  const self = await (await request('/me')).json();
  assert.deepEqual(self.featuredBadgeIds, []);
  assert.equal(self.earnedBadgeIds.length, 4);
  assert.equal((await patch(chosen, '')).status, 401);
  for (const role of ['Teacher', 'Admin', 'Super Admin']) assert.equal((await patch(chosen, role)).status, 403);
  for (const invalid of [null, 2, 'java:first-steps', [false], ['java:first-solution'], ['made-up'],
    [chosen[0], chosen[0]], [...chosen, 'python:first-steps']]) assert.equal((await patch(invalid)).status, 400);
  assert.equal((await request('/me/badges', 'Student', { badgeIds: [], userId: 'someone' })).status, 400);
  assert.equal(saved, null);
  assert.deepEqual((await (await patch(chosen)).json()).featuredBadgeIds, chosen);
  assert.deepEqual((await (await request('/me')).json()).featuredBadgeIds, chosen);
  const visitor = await (await request('/profiles/student', 'Teacher')).json();
  assert.deepEqual(visitor.featuredBadgeIds, chosen);
  assert.equal(visitor.earnedBadgeIds, undefined);
  assert.equal(visitor.email, undefined);
  assert.equal((await request('/profiles/student', '')).status, 401);
  assert.equal((await patch(['java:language-champion'])).status, 400);
  assert.deepEqual(JSON.parse(saved), chosen);
  assert.deepEqual((await (await patch([])).json()).featuredBadgeIds, []);
  assert.deepEqual((await (await request('/profiles/student')).json()).featuredBadgeIds, []);
  assert.equal((await (await request('/me', 'Teacher')).json()).earnedBadgeIds, undefined);
});
