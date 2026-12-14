const test = require('node:test');
const assert = require('node:assert/strict');
const { createServer } = require('node:http');
const { createApiHandler } = require('../src/http/api');
const { DashboardService, upcomingQuizzes } = require('../src/dashboard/dashboard.service');
const { dashboardRoutes } = require('../src/dashboard/dashboard.controller');
const { adminLessonSubmissionsRoutes } = require('../src/learning/lesson-submissions.controller');

test('active quizzes take priority, constrained by the earlier of the timer and due date', () => {
  const now = Date.parse('2026-12-14T00:00:00Z');
  const minutes = n => new Date(now + n * 60000);
  const items = upcomingQuizzes([
    { id: 'soon', dueAt: minutes(5) },
    { id: 'expired', startedAt: minutes(-20), minutes: 20 },
    { id: 'active', startedAt: minutes(-10), minutes: 20, dueAt: minutes(25) },
    { id: 'closed', dueAt: minutes(-2) },
    { id: 'future', dueAt: minutes(2881) },
    { id: 'boundary', dueAt: minutes(2880) },
    { id: 'untimed', startedAt: minutes(-5) },
  ], now);
  assert.deepEqual(items.map(item => item.id), ['active', 'untimed', 'soon', 'boundary']);
  assert.equal(items[0].dueAt, minutes(10).toISOString());
  assert.equal(items[1].dueAt, null);
  assert.equal(items[2].kind, 'quiz');
});

test('dashboard reads use the signed-in identity and submission detail requires Super Admin', async t => {
  const db = { query: async (sql, args) => {
    assert.match(sql, /^SELECT/);
    assert.deepEqual(args, ['signed-in-user']);
    if (sql.includes('COUNT(DISTINCT')) return [{ total: '7' }];
    if (sql.includes('COUNT(r.id)')) return [{ id: 'class', name: 'Java', pending: '2' }];
    return [];
  } };
  const routes = [
    ...dashboardRoutes(new DashboardService(db)),
    ...adminLessonSubmissionsRoutes({ detail: id => ({ id }) }),
  ];
  const api = createApiHandler(routes, {
    authenticate: async token => ({ id: 'signed-in-user', roleName: token }),
  }, { FRONTEND_ORIGIN: 'http://localhost:5173', TRUST_PROXY_HOPS: 0 });
  const server = createServer(api);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => { server.closeAllConnections(); return new Promise(resolve => server.close(resolve)); });
  const get = (path, role) => fetch(`http://127.0.0.1:${server.address().port}/api/v1/${path}`,
    { headers: role ? { Authorization: 'Bearer ' + role } : {} });
  const page = 'me/dashboard?userId=other';
  assert.equal((await get(page)).status, 401);
  assert.equal((await get(page, 'Admin')).status, 403);
  const response = await get(page, 'Student');
  assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
  assert.deepEqual((await response.json()).items, []);
  const teacher = await (await get(page, 'Teacher')).json();
  assert.equal(teacher.students, 7);
  assert.equal(teacher.items[0].count, 2);
  const review = 'admin/dashboard/submissions/abc';
  assert.equal((await get(review, 'Admin')).status, 403);
  assert.deepEqual(await (await get(review, 'Super Admin')).json(), { id: 'abc' });
});
