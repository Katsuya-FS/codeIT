import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const test = require('node:test');
const assert = require('node:assert/strict');
const { lessons } = require('../src/learning/fundamentals-v1/lessons');
const { challenges, languages, names, program } = require('../src/learning/fundamentals-v1/challenges');
const runner = import('../runner/polyglot-subsets.mjs');

// These solutions belong exclusively to tests. The application never imports them.
function reference(language, n) {
  const python = language === 'python', java = language === 'java';
  const read = java ? 'input.nextInt()' : 'int.Parse(Console.ReadLine())';
  const text = java ? 'input.next()' : 'Console.ReadLine()';
  const out = java ? 'System.out.println' : 'Console.WriteLine';
  const word = java ? 'String' : 'string';
  const len = java ? 'code.length()' : 'code.Length';
  const char = java ? 'code.charAt(i)' : 'code[i]';
  const discount = java ? 'discount' : 'Discount';
  const low = java ? 'isLow' : 'IsLow';
  const py = [
    'print("Hello, Python!")',
    'a = int(input())\nb = int(input())\nprint(a + b)',
    'n = int(input())\nif n % 2 == 0:\n    print("Even")\nelse:\n    print("Odd")',
    'n = int(input())\ntotal = 0\nfor i in range(1, n + 1):\n    total += i\nprint(total)',
    'word = input()\nprint(word[::-1])',
    'quantity = int(input())\nprice = int(input())\nprint(quantity * price)',
    'n = int(input())\nk = int(input())\nprint(str(n // k) + " boxes, " + str(n % k) + " remaining")',
    'price = int(input())\nif price >= 1000:\n    print("Free Shipping")\nelse:\n    print("Standard Shipping")',
    'n = int(input())\ncount = 0\nfor i in range(n):\n    amount = int(input())\n    if amount > 0:\n        count += 1\nprint(count)',
    'def discount(price):\n    return price * 9 // 10\nprint(discount(int(input())))',
    'code = input()\ncount = 0\nfor letter in code:\n    if letter >= "A" and letter <= "Z":\n        count += 1\nprint(count)',
    'n = int(input())\nscores = []\nfor i in range(n):\n    scores.append(int(input()))\nprint(max(scores))',
    'n = int(input())\nsales = []\ncount = 0\nfor i in range(n):\n    sales.append(int(input()))\nfor value in sales:\n    if value >= 100:\n        count += 1\nprint(count)',
    'stock = int(input())\nrequested = int(input())\nif requested <= stock:\n    print("Approved")\nelse:\n    print("Rejected")',
    `def is_low(value):
    return value > 0 and value < 5

n = int(input())
values = []
valid = n > 0 and n <= 100
if valid:
    for i in range(n):
        value = int(input())
        if value < 0 or value > 100000:
            valid = False
        values.append(value)
if valid:
    total = 0
    low = 0
    empty = 0
    for value in values:
        total += value
        if is_low(value):
            low += 1
        if value == 0:
            empty += 1
    print("Total Products: " + str(n))
    print("Total Stock: " + str(total))
    print("Low Stock: " + str(low))
    print("Out of Stock: " + str(empty))
else:
    print("Invalid Input")`,
  ];
  if (python) return py[n-1];
  const prefix = 'int n = ' + read + '; ';
  const loop = 'for (int i = 0; i < n; i++)';
  const collect = prefix + 'int[] values = new int[n]; ' + loop + ' { values[i] = ' + read + '; } ';
  const body = [
    out + '("Hello, ' + names[language] + '!");',
    prefix + out + '(n + ' + read + ');',
    prefix + 'if (n % 2 == 0) ' + out + '("Even"); else ' + out + '("Odd");',
    prefix + 'int total = 0; for(int i=1;i<=n;i++) total += i; ' + out + '(total);',
    word + ' code = ' + text + '; ' + out + '(' + (java ? 'new StringBuilder(code).reverse().toString()' : 'new string(code.Reverse().ToArray())') + ');',
    prefix + out + '(n * ' + read + ');',
    prefix + 'int k = ' + read + '; ' + out + '(n / k + " boxes, " + n % k + " remaining");',
    prefix + 'if (n >= 1000) ' + out + '("Free Shipping"); else ' + out + '("Standard Shipping");',
    prefix + 'int count = 0; ' + loop + ' { if (' + read + ' > 0) count++; } ' + out + '(count);',
    prefix + out + '(' + discount + '(n));',
    word + ' code = ' + text + '; int count = 0; for (int i = 0; i < ' + len + '; i++) { char c = ' + char + "; if (c >= 'A' && c <= 'Z') count++; } " + out + '(count);',
    collect + 'int best = values[0]; ' + loop + ' { if (values[i] > best) best = values[i]; } ' + out + '(best);',
    collect + 'int count = 0; ' + loop + ' { if (values[i] >= 100) count++; } ' + out + '(count);',
    prefix + 'if (' + read + ' <= n) ' + out + '("Approved"); else ' + out + '("Rejected");',
    prefix + 'if (n <= 0 || n > 100) { ' + out + '("Invalid Input"); return; } int[] values = new int[n]; ' +
      loop + ' { values[i] = ' + read + '; if(values[i] < 0 || values[i] > 100000) { ' + out + '("Invalid Input"); return; } } ' +
      'int total=0; int low=0; int empty=0; ' + loop + ' { total += values[i]; if (' + low + '(values[i])) low++; if (values[i] == 0) empty++; } ' +
      out + '("Total Products: " + n); ' + out + '("Total Stock: " + total); ' + out + '("Low Stock: " + low); ' + out + '("Out of Stock: " + empty);',
  ];
  const helper = n === 10 ? 'static int ' + discount + '(int price) { return price * 9 / 10; }'
    : n === 15 ? 'static ' + (java ? 'boolean' : 'bool') + ' ' + low + '(int value) { return value > 0 && value < 5; }' : '';
  return (!java && n === 5 ? 'using System.Linq;\n' : '') + program(language, body[n-1], helper, n !== 1);
}

for (const language of languages) {
  test(language + ' validates all worked examples, three checks each and complete practice coverage', async () => {
    const { interpretCode } = await runner;
    const units = lessons.filter(l => l.language === language);
    assert.equal(units.length, 10);
    assert.deepEqual(new Set(units.flatMap(l => l.exercises)), new Set(challenges.filter(c => c.language === language).map(c => c.id)));
    for (const { details: d } of units) {
      assert.equal(d.checks.length, 3);
      assert.equal(interpretCode(language, d.code, d.input).trimEnd(), d.output, d.title);
    }
  });
  test(language + ' validates all grading fixtures, blank starters, sample-only answers and interactive runs', async () => {
    const { evaluateCodeSubmission, createInteractiveCodeProgram } = await runner;
    const tasks = challenges.filter(t => t.language === language);
    assert.equal(tasks.length, 15);
    for (const task of tasks) {
      const { sequence, sample, hidden, starterCode, title } = task;
      const cases = [sample, ...hidden];
      assert.equal(new Set(cases.map(t => t.input)).size, cases.length);
      assert.ok(sequence === 1 || hidden.length >= 8);
      assert.ok(starterCode.includes(task.details.instructions));
      const submit = code => evaluateCodeSubmission(language, code, sample.input, cases).checks.every(Boolean);
      assert.ok(!submit(starterCode), title);
      if (sequence !== 1) assert.ok(!submit(program(language, (language === 'java' ? 'System.out.println' : language === 'python' ? 'print' : 'Console.WriteLine') +
        '(' + JSON.stringify(sample.expected) + ')' + (language === 'python' ? '' : ';'))), title);
      const code = task.details.instructions + '\n' + reference(language, sequence);
      assert.ok(submit(code), title);
      const session = createInteractiveCodeProgram(language, code);
      const inputs = sample.input.split('\n');
      let step = session.next(), output = '';
      while (!step.done) {
        if (step.value.type === 'output') { output += step.value.text; step = session.next(); }
        else step = session.next(inputs.shift());
      }
      assert.equal(output.trimEnd(), sample.expected, title);
    }
  });
}

test('runner boundaries, input errors, negative division, comments and local scope', async () => {
  const { interpretCode: run } = await runner;
  assert.equal(run('python', 'print(-7 // 2) # floor\nprint(-7 % 2)\nprint(7 / 2)'), '-4\n1\n3.5\n');
  assert.equal(run('csharp', 'Console.WriteLine(-7 / 2); // truncate'), '-3\n');
  assert.equal(run('python', 'def change(x):\n    x += 1\n    return x\nx = 1\nprint(change(x))\nprint(x)'), '2\n1\n');
  assert.equal(run('python', 'values = [2, 3]\nvalues[0] = 8\nprint(values[0])'), '8\n');
  assert.equal(run('python', 'n = int(input())\nword = input()\nprint(word, n)', '5\nhello'), 'hello 5\n');
  assert.equal(run('python', 'c = "F"\nprint("A" <= c <= "Z")'), 'True\n');
  assert.equal(run('csharp', 'int n = int.Parse(Console.ReadLine()); string text = Console.ReadLine(); Console.WriteLine(text);', '5\nhello'), 'hello\n');
  assert.equal(run('python', 'if False:\n    name = "A"\nelse:\n    name = "B"\nprint(name)'), 'B\n');
  assert.throws(() => run('python', 'def again():\n    return again()\nagain()'), /depth/);
  assert.throws(() => run('python', 'while True:\n    pass'), /iterations/);
  assert.throws(() => run('csharp', 'int[] x = new int[10001];'), /collection/);
  assert.throws(() => run('python', 'n = int(input())','abc'), /whole number/);
  assert.throws(() => run('python', 'if True:\nprint(1)'), /indent/);
  assert.throws(() => run('python', 'x = "a"\nfor i in range(20):\n    x += x'), /limit/);
});

test('grading uses the server sample, keeps private cases out of responses and rewards exactly once', async t => {
  const { ChallengesController } = require('../src/learning/challenges.controller');
  const { evaluateCodeSubmission } = await runner;
  const student = { id: 'student' };
  const cases = [
    { input: '5', expected: '10', sample: 1 },
    { input: '7981', expected: '15962', sample: 0 },
    { input: '0', expected: '0', sample: 0 },
  ];
  let rewards = 0, transactions = 0;
  const db = {
    query: async (sql, args) => {
      if (sql.includes('SELECT user_id')) return [{ user_id: student.id }];
      if (sql.includes('FROM CodingChallenges')) return [{ id: 'task', language: 'python' }];
      if (sql.includes('FROM ChallengeTestCases')) return cases;
      if (sql.startsWith('INSERT IGNORE INTO `PointLedgerEntries`')) {
        assert.equal(args[1], student.id);
        return { affectedRows: rewards++ ? 0 : 1 };
      }
      if (sql.startsWith('UPDATE StudentProfiles') || sql.includes('StudentChallengeCompletions')) return {};
      throw Error(sql);
    },
    transaction: async action => { transactions++; return action(db); },
  };
  const controller = new ChallengesController(db, { JAVA_RUNNER_URL: 'http://runner.test', JAVA_RUNNER_TOKEN: 'test' });
  const fetch = t.mock.method(globalThis, 'fetch', async (_, init) => {
    const payload = JSON.parse(init.body);
    assert.equal(payload.customInput, '5');
    return Response.json(evaluateCodeSubmission(payload.language, payload.code, payload.customInput, payload.cases));
  });
  const submit = code => controller.submit(student, 'task', { code, input: '100' });
  const partial = await submit('print(10)');
  assert.equal(partial.correctness, 33.33);
  assert.equal(partial.sample.passed, true);
  assert.deepEqual(partial.hidden, { passed: 0, total: 2 });
  assert.doesNotMatch(JSON.stringify(partial), /7981|15962/);
  assert.equal(transactions, 0);
  const solution = 'print(int(input()) * 2)';
  assert.equal((await submit(solution)).pointsAwarded, 5);
  assert.equal((await submit(solution)).pointsAwarded, 0);
  fetch.mock.mockImplementation(async () => Response.json({ checks: [true, true, 'true'] }));
  await assert.rejects(submit(solution), /incomplete result/);
  assert.equal(transactions, 2);
});

test('comparison preserves internal spaces, case and line order while normalizing final whitespace', async () => {
  const { evaluateCodeSubmission } = await runner;
  const cases = ['Order Total\r\n4  ', 'Order  Total\n4', 'order total\n4', '4\nOrder Total']
    .map(expected => ({ input: '', expected }));
  const result = evaluateCodeSubmission('python', 'print("Order Total")\nprint(4)', '', cases);
  assert.deepEqual(result.checks, [true, false, false, false]);
});
