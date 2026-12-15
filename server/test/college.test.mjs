import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const assert = require('node:assert/strict');
const test = require('node:test');
const { collegeTasks, registry, taskRegistry } = require('../src/learning/college-v1');
const { checkLab, simulationConfig } = require('../src/learning/college-v1/labs');
const { program, languages } = require('../src/learning/fundamentals-v1/challenges');
const { ChallengesController } = require('../src/learning/challenges.controller');
const runner = import('../runner/polyglot-subsets.mjs');

const query =
  "select c.id, sum(o.amount) as total from customers c join orders o on c.id=o.customer_id where o.month=5 and o.status='paid' group by c.id";
const solutions = {
  14: [2, 2, 2, 2, 2],
  17: [2, 1, 2, 3, 2],
  18: [2, 2, 2, 2],
  21: [2, 2, 2, 2],
  23: [2, 1, 3, 4],
  24: [2, 1, 3, 2],
  27: [2, 2, 1, 1, 2, 1, 2],
  28: [2, 3, 3, 2, 1, 2, 1, 1],
};
function solution(n) {
  return { values: n === 25 ? [query] : simulationConfig(n).fields.map((f, i) => f[solutions[n][i]]) };
}

test('an earned completion bonus survives expansion and is never doubled', () => {
  const { learnerLevel } = require('../src/learning/student-summary');
  assert.deepEqual(learnerLevel(150, 30, 84, true), { level: 3, lessonsComplete: false });
  assert.deepEqual(learnerLevel(150, 84, 84, true), { level: 3, lessonsComplete: true });
  assert.equal(learnerLevel(150, 30, 84).level, 2);
});

test('college registry covers each language and links every task exactly once', async () => {
  assert.equal(registry.length, 84);
  assert.equal(new Set(registry.map((u) => u.versionId)).size, 84);
  assert.equal(taskRegistry.size, 99);
  assert.equal(new Set(registry.flatMap((u) => u.exercises)).size, 99);
  for (const lang of languages) {
    const rows = collegeTasks.filter((t) => t.language === lang);
    assert.equal(rows.filter((t) => t.lab).length, 9);
    assert.equal(rows.filter((t) => !t.lab).length, 9);
    assert.equal(new Set(rows.filter((t) => t.meta.project).map((t) => t.meta.subject)).size, 6);
  }
  for (const u of registry) {
    assert.equal(u.details.questions.length, 3);
    for (const q of u.details.questions) {
      assert.equal(new Set(q.options).size, 3);
      assert.ok(q.explanation && q.options[q.correct]);
    }
    for (const id of u.exercises) assert.equal(taskRegistry.get(id).meta.lessonId, u.id);
  }
});
test('each built-in quiz question has its own self-contained study material', () => {
  const questions = registry.flatMap((u) => u.details.questions);
  assert.equal(questions.length, 252);
  for (const { details } of registry) {
    const recaps = details.questions.map((q) => JSON.stringify([q.context, q.code, q.visual]));
    assert.equal(new Set(recaps).size, 3, details.title);
    for (const q of details.questions) {
      assert.match(q.prompt, /\?$/);
      for (const text of [q.context, q.hint, q.review]) {
        assert.ok(text?.trim(), q.prompt);
        assert.notEqual(text, q.explanation);
        assert.doesNotMatch(text, /correct answer|answer is|option [abc]\b/i);
      }
      assert.notEqual(q.hint, q.review);
      if (q.visual) {
        assert.ok(q.visual.columns.length && q.visual.rows.length);
        for (const row of q.visual.rows) assert.equal(row.length, q.visual.columns.length);
      }
    }
  }
});

test('quiz snippets run in the selected language with the question inputs', async () => {
  const { interpretCode } = await runner;
  for (const lang of languages) {
    const question = (seq, i) => registry.find((u) => u.language === lang && u.sequence === seq).details.questions[i];
    for (const [seq, index, output] of [
      [1, 1, 'Catalog'],
      [1, 2, 'Catalog\nReady'],
      [2, 1, undefined],
      [3, 1, '3'],
      [4, 0, 'Warning'],
      [4, 1, 'Normal'],
      [5, 0, '8'],
      [5, 1, '12'],
      [5, 2, '4\n8\n12'],
      [6, 1, '33'],
      [7, 0, 'K'],
      [8, 2, ''],
    ]) {
      const q = question(seq, index);
      const code = seq === 6 ? q.code : program(lang, q.code);
      const result = interpretCode(lang, code, '').trim();
      if (output !== undefined) assert.equal(result, output, lang + ' ' + q.prompt);
      if (seq === 4 || seq === 7) assert.equal(result, q.options[q.correct]);
    }
    assert.match(question(4, 0).code, /temperature = 17/);
    assert.match(question(4, 1).code, /temperature = 18/);
    assert.deepEqual(
      question(10, 0).visual.rows.map((r) => r[1]),
      ['31', '35'],
    );
    assert.deepEqual(
      question(10, 1).visual.rows.map((r) => r[1]),
      ['−1', '20'],
    );
  }
});

test('all new worked examples execute as traced', async () => {
  const { interpretCode } = await runner;
  for (const u of registry.filter((l) => l.sequence > 10)) {
    const d = u.details;
    assert.ok(d.frames.every((f) => d.code.split('\n')[f.line - 1]?.trim() && f.state && f.explanation));
    assert.equal(d.frames.at(-1).output, d.output);
    const actual = interpretCode(u.language, d.code, '');
    assert.equal(actual.trim(), d.output, u.language + u.sequence + JSON.stringify(actual));
  }
});
test('simulations validate configurations, keep hidden scenarios private and block invalid settings', () => {
  for (const { lab: n } of collegeTasks.filter((t) => t.lab)) {
    const body = solution(n);
    assert.equal(checkLab(n, body, true).completed, true, 'lab ' + n);
    assert.equal(checkLab(n, body, false).completed, false);
    assert.equal(checkLab(n, body, false).sample.passed, true);
    assert.equal(simulationConfig(n).hidden, undefined);
    assert.throws(() => checkLab(n, { values: [], passed: true }, true));
    assert.throws(() => checkLab(n, { values: ['?'] }, true));
    if (n !== 25)
      for (const [i, f] of simulationConfig(n).fields.entries()) {
        const changed = [...body.values];
        changed[i] = f.slice(1).find((v) => v !== changed[i]);
        assert.equal(checkLab(n, { values: changed }, true).completed, false, n + ' ' + f[0]);
      }
  }
});
test('report grammar accepts equivalent joins, rejects incomplete queries and extra statements', () => {
  const valid =
    "SELECT customer_id, SUM(amount) FROM orders AS a INNER JOIN customers AS b ON a.customer_id=b.id WHERE 'paid'=status AND 5=month GROUP BY customer_id ORDER BY customer_id;";
  assert.ok(checkLab(25, { values: [valid] }, true).completed);
  assert.ok(!checkLab(25, { values: [query.replace('o.month=5 and ', '')] }, true).completed);
  for (const sql of ['select *', query + '; select 1', query.repeat(10), query.replace('amount', 'bad')])
    assert.throws(() => checkLab(25, { values: [sql] }, true));
});
test('simulation actions separated from code, one reward across resubmissions', async () => {
  const task = collegeTasks.find((t) => t.lab === 25);
  const ids = new Set();
  const db = {
    transaction: (fn) => fn(db),
    query: async (sql, args) => {
      if (sql.startsWith('SELECT')) return [{ id: task.id, language: 'java' }];
      if (sql.startsWith('UPDATE')) return {};
      const key = args.slice(1).join('/');
      const affectedRows = Number(!ids.has(key));
      ids.add(key);
      return { affectedRows };
    },
  };
  const ctl = new ChallengesController(db, {});
  const user = { id: 'student' };
  for (const method of ['run', 'coach', 'submit', 'startInteractiveSession'])
    await assert.rejects(ctl[method](user, task.id, { code: 'x' }), /workspace/);
  for (const mode of ['run', 'submit', 'submit']) {
    const expected = mode === 'submit' && !ids.size ? 5 : 0;
    assert.equal((await ctl.simulation(user, task.id, mode, solution(25))).pointsAwarded, expected);
  }
});

function reference(lang, n) {
  const py = lang === 'python',
    java = lang === 'java',
    read = java ? 'input.nextInt()' : 'int.Parse(Console.ReadLine())';
  const isQueue = n === 22;
  if (py)
    return (
      {
        11: 'd = int(input())\nv = int(input())\nif d < 0 or v < 0:\n    print("Invalid")\nelif v >= 1000:\n    print(0)\nelif d <= 5:\n    print(50)\nelse:\n    print(50 + (d - 5) * 8)',
        12: 'n = int(input())\ns = 0\nok = n > 0\nfor i in range(n):\n    a = int(input())\n    b = int(input())\n    if a < 1 or b < 0:\n        ok = False\n    s += a * b\nif not ok:\n    print("Invalid")\nelse:\n    d = 0\n    if s >= 1000:\n        d = s // 10\n    print("Subtotal: " + str(s))\n    print("Discount: " + str(d))\n    print("Total: " + str(s - d))',
        13: 'def pay(h, r):\n    if h > 40:\n        return (h * 2 - 40) * r\n    return h * r\na = int(input())\nb = int(input())\nr = int(input())\nprint(pay(a, r) + pay(b, r))',
        15: 'n = int(input())\ns = 0\nk = 0\nfor i in range(n):\n    p = int(input()) * int(input())\n    s += p\n    if p >= 5000:\n        k += 1\nprint("Employees: " + str(n))\nprint("Payroll: " + str(s))\nprint("At threshold: " + str(k))',
        16: 'p = int(input())\ns = int(input())\nn = int(input())\na = n * p\nif n >= 10:\n    a -= 50\nif n == 0 or n > s:\n    print("Unavailable")\nelif a < 0:\n    print(0)\nelse:\n    print(a)',
        19: 'n = int(input())\na = []\nk = 0\nfor i in range(n):\n    v = int(input())\n    found = False\n    for j in range(i):\n        if a[j] == v:\n            found = True\n    if found:\n        k += 1\n    a.append(v)\nprint(k)',
        26: 'i = int(input())\nc = int(input())\nif i < 1 or c < 0:\n    print("Invalid")\nelse:\n    print("{\\"id\\":" + str(i) + ",\\"cents\\":" + str(c) + "}")',
      }[n] ??
      'n = int(input())\na = []\nh = 0\nt = 0\nfor i in range(n):\n    v = int(input())\n    if v > 0:\n        a.append(0)\n        a[t] = v\n        t += 1\n    elif h == t:\n        print("Empty")\n    else:\n        ' +
        (isQueue ? 'print(a[h])\n        h += 1' : 't -= 1\n        print(a[t])') +
        '\nprint("Remaining: " + str(t - h))'
    );
  const loop = 'for(int i=0;i<n;i++)';
  const body =
    {
      11: 'int v=READ;if(n<0||v<0) SAY("Invalid"); else if(v>=1000) SAY(0); else if(n<=5) SAY(50); else SAY(50+(n-5)*8);',
      12:
        'int s=0;if(n<1){SAY("Invalid");return;}' +
        loop +
        '{int a=READ;int b=READ;if(a<1||b<0){SAY("Invalid");return;}s+=a*b;}int d=0;if(s>=1000)d=s/10;SAY("Subtotal: "+s);SAY("Discount: "+d);SAY("Total: "+(s-d));',
      13: 'int b=READ;int r=READ;SAY(pay(n,r)+pay(b,r));',
      15:
        'int s=0;int k=0;' +
        loop +
        '{int p=READ*READ;s+=p;if(p>=5000)k++;}SAY("Employees: "+n);SAY("Payroll: "+s);SAY("At threshold: "+k);',
      16: 'int s=READ;int k=READ;int a=k*n;if(k>=10)a-=50;if(k==0||k>s)SAY("Unavailable");else if(a<0)SAY(0);else SAY(a);',
      19: 'int[] a=new int[n];int k=0;' + loop + '{a[i]=READ;int f=0;for(int j=0;j<i;j++){if(a[j]==a[i])f=1;}k+=f;}SAY(k);',
      26: 'int c=READ;if(n<1||c<0)SAY("Invalid");else SAY("{\\"id\\":"+n+",\\"cents\\":"+c+"}");',
    }[n] ??
    'int[] a=new int[n];int h=0;int t=0;' +
      loop +
      '{int v=READ;if(v>0){a[t]=v;t++;}else if(h==t)SAY("Empty");else{' +
      (isQueue ? 'SAY(a[h]);h++;' : 't-=1;SAY(a[t]);') +
      '}}SAY("Remaining: "+(t-h));';
  return program(
    lang,
    ('int n=READ;' + body).replaceAll('READ', read).replaceAll('SAY', java ? 'System.out.println' : 'Console.WriteLine'),
    n === 13 ? 'static int pay(int h,int r){if(h>40)return (h*2-40)*r;return h*r;}' : '',
    true,
  );
}
for (const lang of languages)
  for (const t of collegeTasks.filter((t) => !t.lab && t.language === lang)) {
    test(lang + ' · ' + t.title, async () => {
      const { evaluateCodeSubmission } = await runner;
      const cases = [t.sample, ...t.hidden];
      const run = (src) => evaluateCodeSubmission(lang, src, t.sample.input, cases);
      const passes = (r) => !r.error && r.checks.length === cases.length && r.checks.every(Boolean);
      assert.ok(t.hidden.length >= 8);
      assert.ok(!passes(run(t.starterCode)));
      const literal = JSON.stringify(t.sample.expected);
      assert.ok(
        !passes(
          run(
            program(
              lang,
              lang === 'python'
                ? 'print(' + literal + ')'
                : (lang === 'java' ? 'System.out.println' : 'Console.WriteLine') + '(' + literal + ');',
            ),
          ),
        ),
      );
      const r = run(t.details.instructions + '\n' + reference(lang, t.sequence - 5));
      assert.ok(passes(r), JSON.stringify(r));
    });
  }
