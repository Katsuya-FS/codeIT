const test = require('node:test');
const assert = require('node:assert/strict');
const { createServer } = require('node:http');
const { createApiHandler } = require('../src/http/api');
const { resolveTitles, selectTitle } = require('../src/gamification/level-titles');
const { MeController, meRoutes, PublicProfilesController } = require('../src/identity/me.controller');

test('automatic titles follow milestones, manual choices survive new awards and loss of the curriculum bonus', () => {
  const levels = ['code-rookie', 'bug-hunter', 'code-builder', 'code-builder', 'code-strategist', 'code-strategist', 'code-strategist', 'code-master'];
  levels.forEach((expected, index) => assert.equal(resolveTitles(index + 1, 1, null).activeTitleId, expected));
  assert.equal(resolveTitles(8, 8, 'bug-hunter').activeTitleId, 'bug-hunter');
  assert.equal(selectTitle(4, 5, 'code-strategist').activeTitleId, 'code-strategist');
  assert.equal(selectTitle(4, 5, null).activeTitleId, 'code-strategist');
  assert.equal(resolveTitles(4, 4, 'code-master').activeTitleId, 'code-builder');
  assert.throws(() => selectTitle(4, 4, 'code-strategist'));
});

function studentDatabase() {
  let equipped = null;
  const db = {
    transaction: action => action(db),
    query: async (sql, params) => {
      if (params?.length) assert.equal(params.at(-1), 'student');
      if (sql.includes('FROM UserAccounts')) return [{ id: 'student', displayName: 'Ada', role: 'Student', bio: '' }];
      if (sql.includes('FOR UPDATE')) return [{ highest_earned_level: 3 }];
      if (sql.startsWith('UPDATE StudentProfiles')) {
        equipped = params[0];
        return { affectedRows: 1 };
      }
      if (sql.includes('FROM StudentProfiles')) return [{ highest_earned_level: 3, equipped_title_id: equipped, total: 200 }];
      if (sql.includes('GROUP BY completion')) return [];
      return [{ total: 0 }];
    },
  };
  return db;
}

test('only students may equip their own earned titles, and null restores automatic mode', async t => {
  const db = studentDatabase();
  const me = new MeController(db);
  const server = createServer(createApiHandler(meRoutes(me), {
    authenticate: async roleName => ({ id: 'student', roleName }),
  }, { FRONTEND_ORIGIN: 'http://localhost:5173', TRUST_PROXY_HOPS: 0 }));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => { server.closeAllConnections(); return new Promise(resolve => server.close(resolve)); });
  const patch = (body, role = 'Student') => fetch(`http://127.0.0.1:${server.address().port}/api/v1/me/title`, {
    method: 'PATCH', headers: { 'Content-Type': 'application/json', ...(role ? { Authorization: 'Bearer ' + role } : {}) },
    body: JSON.stringify(body),
  });
  assert.equal((await patch({}, '')).status, 401);
  for (const role of ['Teacher', 'Admin', 'Super Admin']) assert.equal((await patch({ titleId: null }, role)).status, 403);
  for (const body of [{}, { titleId: 2 }, { titleId: 'code-master' }, { titleId: 'custom' }, { titleId: null, userId: 'other' }]) {
    assert.equal((await patch(body)).status, 400);
  }
  const chosen = await (await patch({ titleId: 'bug-hunter' })).json();
  assert.equal(chosen.automatic, false);
  const self = await me.getProfile({ id: 'student', roleName: 'Student' });
  assert.deepEqual(self.titles.earnedTitleIds, ['code-rookie', 'bug-hunter', 'code-builder']);
  assert.equal(self.summary.activeTitleId, 'bug-hunter');
  const profile = await new PublicProfilesController(db).getPublicProfile('student');
  assert.equal(profile.summary.activeTitleId, 'bug-hunter');
  assert.equal(profile.titles, undefined);
  assert.equal(profile.email, undefined);
  const automatic = await (await patch({ titleId: null })).json();
  assert.equal(automatic.automatic, true);
  assert.equal(automatic.activeTitleId, 'code-builder');
});
