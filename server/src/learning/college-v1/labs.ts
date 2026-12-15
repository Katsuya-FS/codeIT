import { BadRequestException } from '../../http/errors';
import { expectedSales, parseReport, store, stores } from './sales';

type Field = [string, ...string[]];
type Simulation = {
  title: string;
  objective: string;
  hint: string;
  demo: string;
  fields: Field[];
  sample: string;
  expected: string;
  hidden: string[];
  evaluate: (values: string[], scenario: string) => string;
};
const labs: Record<number, Simulation> = {
  14: {
    title: 'Employee Record Manager',
    objective:
      'Configure a directory that accepts a new positive ID, rejects duplicates and invalid IDs, then survives a restart.',
    hint: 'A displayed list and a saved file have different lifetimes. Check identity before saving.',
    demo: 'Follow the keys from left to right. With a new record, saving to memory alone loses the record on restart.',
    fields: [
      ['Identity', 'Name', 'Employee ID'],
      ['New record action', 'Ignore', 'Insert'],
      ['Existing key', 'Append', 'Reject'],
      ['Storage', 'Memory', 'File'],
      ['ID validation', 'Any', 'Positive only'],
    ],
    sample: '1 Ana, 2 Ben',
    expected: 'Accepted · Accepted\nReloaded: 1 Ana, 2 Ben',
    hidden: ['1 Ana, 1 Bo', '1 Ana, 2 Ana', '0 Lee', '-1 Sol', '4 May, 4 May', '3 Dee, 2 Ray, 3 Ray'],
    evaluate: ([key, add, repeat, storage, rule], s) => {
      const rows: string[] = [];
      const log = s.split(', ').map((row) => {
        const index = key === 'Name' ? 1 : 0;
        const duplicate = rows.some((r) => r.split(' ')[index] === row.split(' ')[index]);
        if ((rule === 'Positive only' && Number(row.split(' ')[0]) <= 0) || (duplicate && repeat === 'Reject'))
          return 'Rejected';
        if (add === 'Insert') rows.push(row);
        return 'Accepted';
      });
      return log.join(' · ') + '\nReloaded: ' + (storage === 'File' ? rows.join(', ') : '');
    },
  },
  17: {
    title: 'Build a Vehicle Hierarchy',
    objective:
      'Connect Car and Bike to a Vehicle contract. A car owns an engine. Set each implementation’s wheel count. Simulate inspections for a mixed fleet.',
    hint: 'Can the object replace a Vehicle? An engine is a component rather than a vehicle.',
    demo: 'An inspection asks each object for wheels(). A car should respond with 4 and a bike with 2.',
    fields: [
      ['Car → Vehicle', 'has a', 'is a'],
      ['Bike → Vehicle', 'is a', 'has a'],
      ['Car → Engine', 'is a', 'has a'],
      ['Car.wheels()', '2', '3', '4'],
      ['Bike.wheels()', '4', '2', '3'],
    ],
    sample: 'Car Bike',
    expected: 'Car: 4 wheels, engine · Bike: 2 wheels',
    hidden: ['Bike', 'Car', 'Bike Car Car', 'Car Car', 'Bike Bike', 'Car Bike Bike'],
    evaluate: ([a, b, e, c, d], s) =>
      s
        .split(' ')
        .map((type) =>
          type === 'Bike'
            ? b === 'is a'
              ? 'Bike: ' + d + ' wheels'
              : 'No Bike contract'
            : a === 'is a'
              ? 'Car: ' + c + ' wheels' + (e === 'has a' ? ', engine' : ', invalid part')
              : 'No Car contract',
        )
        .join(' · '),
  },
  18: {
    title: 'Library Borrowing Application',
    objective:
      'Wire a library form with one available copy. Reject blank member IDs. Allow borrowing only when a copy is available. A return restores one copy at most.',
    hint: 'Try two consecutive clicks. The second handler must read the updated stock.',
    demo: 'Each event changes the display. A rejected request leaves the copy count untouched.',
    fields: [
      ['Borrow button', 'Return', 'Borrow'],
      ['Member check', 'Optional', 'Required'],
      ['Unavailable book', 'Allow loan', 'Reject'],
      ['Return button', 'Add without limit', 'Restore up to one', 'Ignore'],
    ],
    sample: 'Borrow, Borrow, Return',
    expected: 'Issued (0) → Unavailable (0) → Returned (1)',
    hidden: [
      'Blank',
      'Return',
      'Borrow, Blank',
      'Borrow, Return, Borrow',
      'Return, Return',
      'Blank, Borrow, Borrow',
      'Borrow, Borrow, Return, Return',
      'Borrow, Return, Blank',
    ],
    evaluate: ([button, check, stock, restore], s) => {
      let copies = 1;
      return s
        .split(', ')
        .map((event) => {
          let result = 'Returned';
          if (event === 'Return' || button === 'Return') {
            if (restore === 'Restore up to one') copies = Math.min(1, copies + 1);
            if (restore === 'Add without limit') copies++;
          } else if (event === 'Blank' && check === 'Required') result = 'Missing member';
          else if (copies < 1 && stock === 'Reject') result = 'Unavailable';
          else {
            copies--;
            result = 'Issued';
          }
          return result + ' (' + copies + ')';
        })
        .join(' → ');
    },
  },
  21: {
    title: 'Route Explorer',
    objective:
      'Build a breadth-first traversal from A. Visit adjacent nodes alphabetically, following directed arrows. Visit each reachable node once.',
    hint: 'Queue neighbors as you discover them. Finish the current distance before starting the next.',
    demo: 'On A→B, A→C, B→D, both B and C are closer than D. Follow the outgoing arrows only.',
    fields: [
      ['Frontier', 'Stack', 'Queue'],
      ['Neighbor order', 'Z to A', 'A to Z'],
      ['Revisit policy', 'Always revisit', 'Visit once'],
      ['Arrows', 'Both directions', 'Outgoing only'],
    ],
    sample: 'AB AC BD CE DA',
    expected: 'A → B → C → D → E',
    hidden: ['AB AC BD', 'CA AB', 'AA', 'AC AB BA', 'AB DE', 'AD DB DC CB', 'AB AC BD CD'],
    evaluate: ([type, order, policy, direction], s) => {
      const waiting = ['A'],
        seen = new Set(['A']),
        visits: string[] = [];
      while (waiting.length && visits.length < 12) {
        const node = (type === 'Queue' ? waiting.shift() : waiting.pop())!;
        visits.push(node);
        const next = s
          .split(' ')
          .flatMap(([a, b]) => (a === node ? [b] : direction === 'Both directions' && b === node ? [a] : []))
          .sort();
        for (const item of order === 'A to Z' ? next : next.reverse()) {
          if (seen.has(item) && policy === 'Visit once') continue;
          seen.add(item);
          waiting.push(item);
        }
      }
      return visits.join(' → ') + (waiting.length ? ' → limit' : '');
    },
  },
  23: {
    title: 'Design a Student Database',
    objective:
      'Design a many-to-many enrollment schema. Student and Course each use a unique ID. A student may enroll once per course. Reject unknown parents.',
    hint: 'Which two keys together describe a single enrollment?',
    demo: 'Existing student IDs are 1 and 2. Course IDs are 7 and 8. Each row uses student/course.',
    fields: [
      ['Student primary key', 'name', 'id'],
      ['Course primary key', 'id', 'title'],
      ['Enrollment uniqueness', 'student', 'course', 'student + course', 'none'],
      ['References', 'None', 'Student only', 'Course only', 'Both foreign keys'],
    ],
    sample: '1/7 1/8 2/7',
    expected: 'Accepted · Accepted · Accepted',
    hidden: ['1/7 1/7', '3/7', '2/9', '1/8 1/8 2/8', '2/7 1/7', '1/7 2/8 3/9'],
    evaluate: ([student, course, unique, fk], s) => {
      if (student !== 'id' || course !== 'id') return 'Parent ID is not a key';
      const seen = new Set<string>();
      return s
        .split(' ')
        .map((pair) => {
          const [a, b] = pair.split('/');
          if ((fk === 'Both foreign keys' || fk === 'Student only') && !['1', '2'].includes(a)) return 'Rejected';
          if ((fk === 'Both foreign keys' || fk === 'Course only') && !['7', '8'].includes(b)) return 'Rejected';
          const k = unique === 'student' ? a : unique === 'course' ? b : pair;
          if (unique !== 'none' && seen.has(k)) return 'Rejected';
          seen.add(k);
          return 'Accepted';
        })
        .join(' · ');
    },
  },
  24: {
    title: 'Repair a Redundant Database',
    objective:
      'Split a roster into Student, Course and Enrollment. Each name and title should have one owner. Keep grades on the relationship. Roll back both writes on failure.',
    hint: 'Can a student receive different grades in two courses? Which key identifies a grade?',
    demo: 'Each row lists student / course / grade. A failed transaction must leave the previous records intact.',
    fields: [
      ['Student name belongs to', 'Enrollment', 'Student'],
      ['Course title belongs to', 'Course', 'Enrollment'],
      ['Grade belongs to', 'Student', 'Course', 'Enrollment'],
      ['On failure', 'Keep partial writes', 'Rollback'],
    ],
    sample: '1/7/A 1/8/B 2/7/C',
    expected: 'Names: 2 · Titles: 2 · Grades: 3',
    hidden: ['1/7/A 1/8/B', '1/7/A 2/7/B', '1/7/A fail', 'fail', '1/7/A 2/8/B fail', '2/8/B 2/7/A 1/7/C'],
    evaluate: ([student, course, grade, mode], s) => {
      const rows = s.split(' ');
      if (mode === 'Rollback' && rows.includes('fail')) rows.pop();
      const count = (owner: string) =>
        owner === 'Enrollment' ? rows.length : new Set(rows.map((row) => row.split('/')[owner === 'Student' ? 0 : 1])).size;
      return 'Names: ' + count(student) + ' · Titles: ' + count(course) + ' · Grades: ' + count(grade);
    },
  },
  25: {
    title: 'Online Store Database',
    objective:
      'Report total paid sales for May (month 5). Return customer ID and total amount, one row per matching customer. Exclude unmatched orders. Compare rows in ascending customer ID order.',
    hint: 'Start with the relationship. Filter by month and payment status before grouping. A customer name may repeat.',
    demo: 'Supported SQL: SELECT key, SUM(amount) FROM table [alias] [INNER] JOIN table [alias] ON key = reference WHERE condition AND condition GROUP BY key [ORDER BY key ASC]. Filters support equality on month and status. Example filter: month = 4. Text literals use single quotes.',
    fields: [['SQL']],
    sample: 'Customers and orders',
    expected: expectedSales(store),
    hidden: [],
    evaluate: () => '',
  },
  27: {
    title: 'API Request Builder',
    objective:
      'Look up item 7 with a read-only request to /items/7. Request JSON. Show the item on success, show missing on 404, sign in on 401 and retry once on 503.',
    hint: 'Check the response code before decoding a product. A missing item and an unavailable service have different next steps.',
    demo: 'The local catalog returns a mock status. Nothing leaves this practice environment.',
    fields: [
      ['Method', 'POST', 'GET', 'DELETE'],
      ['Path', '/items', '/items/7', '/orders/7'],
      ['Accept', 'application/json', 'text/plain'],
      ['200', 'Show item', 'Show missing'],
      ['401', 'Retry once', 'Sign in'],
      ['404', 'Show missing', 'Retry once'],
      ['503', 'Show item', 'Retry once', 'Show missing'],
    ],
    sample: '200 404',
    expected: 'Show item · Show missing',
    hidden: ['401', '503', '404 401 503', '503 200', '401 200', '404'],
    evaluate: ([method, path, format, ...responses], s) =>
      method !== 'GET' || path !== '/items/7' || format !== 'application/json'
        ? 'Request rejected'
        : s
            .split(' ')
            .map((code) => responses[['200', '401', '404', '503'].indexOf(code)])
            .join(' · '),
  },
  28: {
    title: 'Integrated Ordering System',
    objective:
      'Connect checkout to inventory, payment and storage. Authenticate first. Reuse a saved receipt on duplicate requests. Stop invalid orders, hold unavailable requests for retry, and release stock after payment denial.',
    hint: 'Think about side effects. Should a repeated order cause a second reservation or payment?',
    demo: 'The storefront supplies a request key. A valid request should reserve, charge and then save. Each scenario starts with fresh state.',
    fields: [
      ['First service', 'Payment', 'Inventory', 'Database'],
      ['Second service', 'Database', 'Inventory', 'Payment'],
      ['Last service', 'Inventory', 'Payment', 'Database'],
      ['Invalid request', 'Continue', 'Reject'],
      ['Duplicate key', 'Use saved receipt', 'Repeat payment'],
      ['Payment denied', 'Keep stock reserved', 'Release stock'],
      ['Service offline', 'Retry later', 'Confirm order'],
      ['Authentication', 'Before reservation', 'After charge'],
    ],
    sample: 'New Duplicate',
    expected: 'Reserved → Charged → Saved · Saved receipt',
    hidden: [
      'Invalid',
      'Offline',
      'New Denied',
      'Denied',
      'New Duplicate Duplicate',
      'Invalid New',
      'Offline New',
      'New Invalid Offline',
    ],
    evaluate: ([a, b, c, invalid, repeat, denied, offline, auth], s) =>
      s
        .split(' ')
        .map((event) => {
          if (auth !== 'Before reservation') return 'Unauthenticated write';
          if (event === 'Invalid' && invalid === 'Reject') return 'Rejected';
          if (event === 'Duplicate' && repeat === 'Use saved receipt') return 'Saved receipt';
          if (event === 'Offline') return offline;
          const log: string[] = [];
          for (const step of [a, b, c]) {
            if (step === 'Payment' && event === 'Denied') {
              log.push('Declined', denied);
              break;
            }
            log.push(step === 'Payment' ? 'Charged' : step === 'Inventory' ? 'Reserved' : 'Saved');
          }
          return log.join(' → ');
        })
        .join(' · '),
  },
};

const policies: Record<number, number[]> = {
  14: [2, 2, 2, 2, 2],
  17: [2, 1, 2, 3, 2],
  18: [2, 2, 2, 2],
  21: [2, 2, 2, 2],
  23: [2, 1, 3, 4],
  24: [2, 1, 3, 2],
  27: [2, 2, 1, 1, 2, 1, 2],
  28: [2, 3, 3, 2, 1, 2, 1, 1],
};

export function simulationConfig(n: number) {
  const { title, objective, hint, demo, fields, sample, expected } = labs[n];
  return {
    title,
    objective,
    hint,
    demo,
    fields,
    sample,
    expected,
    lab: n,
    initial: fields.map(() => ''),
    store: n === 25 ? store : undefined,
  };
}
export function simulationTask(n: number) {
  const { title, objective, hint, demo, sample, expected } = simulationConfig(n);
  return {
    title,
    hint,
    statement: objective,
    starterCode: '',
    sample: { input: sample, expected },
    hidden: [],
    details: { objective, constraints: demo, rules: objective, practice: hint, instructions: objective },
  };
}

export function checkLab(n: number, body: unknown, submit: boolean) {
  const lab = labs[n];
  const values = (body as { values?: unknown })?.values;
  if (
    !lab ||
    !Array.isArray(values) ||
    Object.keys(body as object).length !== 1 ||
    values.length !== lab.fields.length ||
    values.some(
      (v, i) => typeof v !== 'string' || !v.trim() || v.length > 1500 || (n !== 25 && !lab.fields[i].slice(1).includes(v)),
    )
  )
    throw new BadRequestException('Complete each setting using the available options.');
  let outputs: string[], expected: string[];
  if (n === 25) {
    const run = parseReport(values[0]);
    const data = submit ? stores : [store];
    outputs = data.map(run);
    expected = data.map(expectedSales);
  } else {
    const cases = submit ? [lab.sample, ...lab.hidden] : [lab.sample];
    const reference = lab.fields.map((field, i) => field[policies[n][i]]);
    outputs = cases.map((s) => lab.evaluate(values, s));
    expected = cases.map((s, i) => (i === 0 ? lab.expected : lab.evaluate(reference, s)));
  }
  const checks = outputs.map((s, i) => s === expected[i]);
  const passed = checks.filter(Boolean).length,
    total = checks.length;
  return {
    status: passed === total ? 'passed' : 'failed',
    passed,
    total,
    correctness: Math.round((passed * 10000) / total) / 100,
    sample: { input: lab.sample, expected: expected[0], actual: outputs[0], passed: checks[0] },
    hidden: { passed: checks.slice(1).filter(Boolean).length, total: total - 1 },
    completed: submit && passed === total,
  };
}
