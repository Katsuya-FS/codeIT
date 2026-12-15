import { program, type Language } from '../fundamentals-v1/challenges';

type Line = [python: string, typed: string, state: string, explanation: string];

// Teach one small decision with actual runnable code in the selected language.
// State after a loop describes the last iteration rather than simulating a debugger.
export function walkthrough(language: Language, lesson: number) {
  const py = language === 'python',
    java = language === 'java';
  const say = py ? 'print' : java ? 'System.out.println' : 'Console.WriteLine';
  const floor = java ? 'wholeHours' : 'WholeHours';
  const scans: Record<number, { lines: Line[]; expression: string; output: string; helper?: string }> = {
    11: {
      lines: [
        ['age = 12', 'int age = 12;', 'age = 12', 'Start with the exact boundary where the two prices meet.'],
        ['fee = 100', 'int fee = 100;', 'fee = 100', 'Begin with the ordinary ticket price.'],
        [
          'if age < 12:\n    fee = 50',
          'if (age < 12) {\n    fee = 50;\n}',
          '12 < 12 → false',
          'Skip the child discount. Change the age to 11 and predict the fee.',
        ],
      ],
      expression: 'fee',
      output: '100',
    },
    12: {
      lines: [
        [
          'counts = [4, -1, 5]',
          'int[] counts = {4, -1, 5};',
          '4, −1, 5',
          'This batch has an invalid value between two valid ones.',
        ],
        ['errors = 0', 'int errors = 0;', 'errors = 0', 'Initialize once, outside the loop.'],
        [
          'for i in range(3):\n    if counts[i] < 0:\n        errors += 1',
          'for (int i = 0; i < 3; i++) {\n    if (counts[i] < 0) errors++;\n}',
          'errors: 0 → 1 → 1',
          'Only the middle reading is invalid. A valid final row does not erase the error.',
        ],
      ],
      expression: 'errors',
      output: '1',
    },
    13: {
      helper: py
        ? 'def whole_hours(minutes):\n    return minutes // 60'
        : 'static int ' + floor + '(int minutes) {\n    return minutes / 60;\n}',
      lines: [
        [
          'first = whole_hours(125)',
          'int first = ' + floor + '(125);',
          'first = 2',
          'The helper returns two whole hours. Five minutes remain.',
        ],
        [
          'second = whole_hours(55)',
          'int second = ' + floor + '(55);',
          'second = 0',
          'Reuse the same conversion rule for the shorter shift.',
        ],
        [
          'hours = first + second',
          'int hours = first + second;',
          'hours = 2',
          'Convert each shift before adding. Combining minutes first would give a different result.',
        ],
      ],
      expression: 'hours',
      output: '2',
    },
    14: {
      lines: [
        [
          'ids = [41, 22, 13]',
          'int[] ids = {41, 22, 13};',
          '41, 22, 13',
          'Load the IDs of existing records from a sample file.',
        ],
        ['matches = 0', 'int matches = 0;', 'new ID = 22', 'Check for an existing employee before insertion.'],
        [
          'for i in range(3):\n    if ids[i] == 22:\n        matches += 1',
          'for (int i = 0; i < 3; i++) {\n    if (ids[i] == 22) matches++;\n}',
          'matches = 1',
          'One record already owns this ID. The insert should be rejected.',
        ],
      ],
      expression: 'matches',
      output: '1',
    },
    16: {
      lines: [
        ['stock = 8', 'int stock = 8;', 'stock = 8', 'Start with one branch’s available quantity.'],
        ['requested = 2', 'int requested = 2;', 'requested = 2', 'Ask the product for two units.'],
        [
          'if requested > 0 and requested <= stock:\n    stock -= requested',
          'if (requested > 0 && requested <= stock) {\n    stock -= requested;\n}',
          'stock = 6',
          'Only change the field after both conditions hold.',
        ],
      ],
      expression: 'stock',
      output: '6',
    },
    17: {
      lines: [
        [
          'wheels = [4, 2, 4]',
          'int[] wheels = {4, 2, 4};',
          '4, 2, 4',
          'These values model the results of asking three vehicles for their wheel counts.',
        ],
        ['parts = 0', 'int parts = 0;', 'parts = 0', 'The repair shop needs one replacement part per wheel.'],
        [
          'for i in range(3):\n    parts += wheels[i]',
          'for (int i = 0; i < 3; i++) {\n    parts += wheels[i];\n}',
          'parts = 10',
          'The calculation is independent of which kind of vehicle supplied each count.',
        ],
      ],
      expression: 'parts',
      output: '10',
    },
    15: {
      lines: [
        ['amounts = [50, 80, 90]', 'int[] amounts = {50, 80, 90};', '50, 80, 90', 'Each row holds a different transaction.'],
        ['total = 0', 'int total = 0;', 'total = 0', 'Start a new total for the current report.'],
        [
          'for i in range(3):\n    total += amounts[i]',
          'for (int i = 0; i < 3; i++) {\n    total += amounts[i];\n}',
          'total: 50 → 130 → 220',
          'The loop adds each row exactly once. Compare with a manual sum.',
        ],
      ],
      expression: 'total',
      output: '220',
    },
    18: {
      lines: [
        ['copies = 1', 'int copies = 1;', 'copies = 1', 'Simulate two requests for one book.'],
        ['loans = 0', 'int loans = 0;', 'loans = 0', 'A request does not automatically create a loan.'],
        [
          'for i in range(2):\n    if copies > 0:\n        copies -= 1\n        loans += 1',
          'for (int i = 0; i < 2; i++) {\n    if (copies > 0) {\n        copies--;\n        loans++;\n    }\n}',
          'copies = 0, loans = 1',
          'After the first request there are no copies left, so the next check fails.',
        ],
      ],
      expression: 'loans',
      output: '1',
    },
    19: {
      lines: [
        [
          'ids = [8, 3, 7, 1]',
          'int[] ids = {8, 3, 7, 1};',
          'target = 7',
          'The input is unsorted. Search from the beginning.',
        ],
        [
          'position = -1',
          'int position = -1;',
          'position = −1',
          'Reserve −1 for an absent key because all valid indices start at zero.',
        ],
        [
          'for i in range(4):\n    if ids[i] == 7:\n        position = i',
          'for (int i = 0; i < 4; i++) {\n    if (ids[i] == 7) position = i;\n}',
          'position = 2',
          'The scan examines four entries. With repeated keys this version returns the last match.',
        ],
      ],
      expression: 'position',
      output: '2',
    },
    20: {
      lines: [
        [
          'line = [7, 3, 9]',
          'int[] line = {7, 3, 9};',
          '[7, 3, 9]',
          'Requests arrived in this order. A queue never sorts by ID.',
        ],
        ['front = 0', 'int front = 0;', 'front = 0', 'The first customer has ID 7 at position zero.'],
        [
          'front += 1',
          'front++;',
          'front = 1',
          'After one service, advance the index. The underlying values need not move.',
        ],
      ],
      expression: 'line[front]',
      output: '3',
    },
    21: {
      helper: py
        ? 'def total(n):\n    if n == 0:\n        return 0\n    return n + total(n - 1)'
        : 'static int sum(int n) {\n    if (n == 0) return 0;\n    return n + sum(n - 1);\n}',
      lines: [
        ['depth = 3', 'int depth = 3;', 'depth = 3', 'Use a small nonnegative starting value.'],
        [
          'answer = total(depth)',
          'int answer = sum(depth);',
          '3 → 2 → 1 → 0',
          'Each call reduces the argument until the base case returns zero. Then the pending additions resolve.',
        ],
      ],
      expression: 'answer',
      output: '6',
    },
    22: {
      lines: [
        [
          'keys = [2, 4, 8, 12, 19]',
          'int[] keys = {2, 4, 8, 12, 19};',
          'target = 12',
          'The list is sorted. Find the first index whose value is at least 12.',
        ],
        [
          'low = 0\nhigh = 5',
          'int low = 0;\nint high = 5;',
          '[0, 5)',
          'Use an exclusive upper bound so the search may return the length.',
        ],
        [
          'while low < high:\n    mid = (low + high) // 2\n    if keys[mid] < 12:\n        low = mid + 1\n    else:\n        high = mid',
          'while (low < high) {\n    int mid = (low + high) / 2;\n    if (keys[mid] < 12) low = mid + 1;\n    else high = mid;\n}',
          '[3, 5) → [3, 4) → [3, 3)',
          'Compare 8, 19 and 12. The bounds meet at index 3.',
        ],
      ],
      expression: 'low',
      output: '3',
    },
    23: {
      lines: [
        ['students = [7, 7, 9]', 'int[] students = {7, 7, 9};', '7, 7, 9', 'Each position represents a single enrollment.'],
        [
          'courses = [3, 4, 3]',
          'int[] courses = {3, 4, 3};',
          '3, 4, 3',
          'Read both arrays at the same index to reconstruct a pair.',
        ],
        [
          'count = 0\nfor i in range(3):\n    if students[i] == 7 and courses[i] == 4:\n        count += 1',
          'int count = 0;\nfor (int i = 0; i < 3; i++) {\n    if (students[i] == 7 && courses[i] == 4) count++;\n}',
          'count = 1',
          'Only the second row matches both sides of this key.',
        ],
      ],
      expression: 'count',
      output: '1',
    },
    24: {
      lines: [
        ['balance = 700', 'int balance = 700;', 'balance = 700', 'Read the last committed balance.'],
        [
          'pending = balance - 90',
          'int pending = balance - 90;',
          'pending = 610',
          'Stage a transfer without changing the committed balance.',
        ],
        [
          'confirmed = False\nif confirmed:\n    balance = pending',
          (java ? 'boolean' : 'bool') + ' confirmed = false;\nif (confirmed) {\n    balance = pending;\n}',
          'balance = 700',
          'The second operation fails. Discard the staged change, like a rollback.',
        ],
      ],
      expression: 'balance',
      output: '700',
    },
    26: {
      lines: [
        ['units = 9', 'int units = 9;', 'units = 9', 'The old record stores whole units separately.'],
        ['fraction = 5', 'int fraction = 5;', 'fraction = 5', 'Five cents represents 0.05 units.'],
        [
          'cents = units * 100 + fraction',
          'int cents = units * 100 + fraction;',
          'cents = 905',
          'Convert both fields into the same unit before addition.',
        ],
      ],
      expression: 'cents',
      output: '905',
    },
    28: {
      lines: [
        ['keys = [14, 14, 21]', 'int[] keys = {14, 14, 21};', '14, 14, 21', 'Two messages carry the same request key.'],
        ['receipts = 0', 'int receipts = 0;', 'receipts = 0', 'Count receipts already saved under key 14.'],
        [
          'for i in range(3):\n    if keys[i] == 14:\n        receipts = 1',
          'for (int i = 0; i < 3; i++) {\n    if (keys[i] == 14) receipts = 1;\n}',
          'receipts = 1',
          'Setting the same state twice has the same effect as setting it once. Real systems enforce this with a unique key.',
        ],
      ],
      expression: 'receipts',
      output: '1',
    },
    25: {
      lines: [
        ['amounts = [5, 7, 5]', 'int[] amounts = {5, 7, 5};', '5, 7, 5', 'Use one customer to isolate the filtering step.'],
        [
          'paid = [1, 0, 1]\ntotal = 0',
          'int[] paid = {1, 0, 1};\nint total = 0;',
          '1 = paid, 0 = pending',
          'A status at each position describes the corresponding order.',
        ],
        [
          'for i in range(3):\n    if paid[i] == 1:\n        total += amounts[i]',
          'for (int i = 0; i < 3; i++) {\n    if (paid[i] == 1) total += amounts[i];\n}',
          'total: 5 → 5 → 10',
          'This is the effect of filtering before summing. Both matching amounts count.',
        ],
      ],
      expression: 'total',
      output: '10',
    },
    27: {
      lines: [
        ['status = 503', 'int status = 503;', 'status = 503', 'Use a local service response for this trace.'],
        ['retries = 0', 'int retries = 0;', 'retries = 0', 'No retry has been scheduled yet.'],
        [
          'if status == 503 and retries == 0:\n    retries += 1',
          'if (status == 503 && retries == 0) {\n    retries++;\n}',
          'retries = 1',
          'Schedule a retry only on temporary failure and only when the budget allows it.',
        ],
      ],
      expression: 'retries',
      output: '1',
    },
  };
  const item = scans[lesson];
  const output = item.output;
  const print = say + '(' + item.expression + ')' + (py ? '' : ';');
  const body = [...item.lines.map((row) => row[py ? 0 : 1]), print].join('\n');
  const code = program(language, body, item.helper);
  let line = code.split('\n').findIndex((l) => l.trim() === body.split('\n')[0]) + 1;
  const frames = item.lines.map((row) => {
    const first = line;
    line += row[py ? 0 : 1].split('\n').length;
    return { line: first, state: row[2], output: '', explanation: row[3] };
  });
  frames.push({
    line,
    state: item.expression + ' → ' + output,
    output,
    explanation: 'Print ' + item.expression + ' after the calculation is complete.',
  });
  return { code, frames, output };
}
