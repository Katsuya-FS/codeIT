import { program, type Language } from '../fundamentals-v1/challenges';

type Definition = {
  title: string;
  objective: string;
  constraints: string;
  rules: string;
  hint: string;
  practice: string;
  inputs: number[][];
  evaluate: (rows: number[]) => string | number;
};

const batches = [
  [3, 4, 2, 4],
  [0],
  [1, 0],
  [3, 1, 1, 1],
  [4, 1, 2, 3, 4],
  [5, 9, 8, 7, 9, 8],
  [2, 0, 0],
  [6, 5, 5, 3, 1, 5, 3],
  [100, ...Array.from({ length: 100 }, (_, i) => i % 41)],
];
const commands = [
  [5, 4, 8, 0, 2, 0],
  [0],
  [1, 0],
  [4, 0, 3, 0, 0],
  [4, 2, 2, 4, 0],
  [6, 5, 7, 0, 9, 0, 0],
  [3, 1, 2, 3],
  [2, 9, 0],
  [100, ...Array.from({ length: 100 }, (_, i) => (i % 3 ? i : 0))],
];
function processEvents(rows: number[], queue: boolean) {
  const pending: number[] = [],
    log: string[] = [];
  for (const id of rows.slice(1)) {
    if (id) pending.push(id);
    else log.push(String((queue ? pending.shift() : pending.pop()) ?? 'Empty'));
  }
  return [...log, 'Remaining: ' + pending.length].join('\n');
}
const operations = 'Read an event count (0–100), then that many IDs (0–999).';
const log = 'Print each removal on its own line, or Empty if none. Finish with Remaining: N.';
export const coding: Record<number, Definition> = {
  11: {
    title: 'Delivery Fee Calculator',
    objective: 'Quote a courier fee from distance and order value.',
    constraints: 'Read distance in km, then order total. Both are integers from −1 to 10000.',
    rules:
      'If either value is negative print Invalid. Otherwise orders of 1000 or more ship free (print 0). For other orders charge 50 through 5 km plus 8 per extra km. Print just the fee.',
    hint: 'Draw the invalid branch first. How many kilometres exceed the included five?',
    practice: 'Test 4, 5 and 6 km on either side of the order threshold.',
    inputs: [
      [7, 450],
      [0, 0],
      [5, 999],
      [6, 1000],
      [6, 999],
      [-1, 1000],
      [5, -1],
      [10000, 1],
      [1, 1001],
    ],
    evaluate: ([km, total]) => (km < 0 || total < 0 ? 'Invalid' : total >= 1000 ? 0 : 50 + 8 * Math.max(km - 5, 0)),
  },
  12: {
    title: 'Retail Checkout System',
    objective: 'Validate a basket and print a receipt in whole currency units.',
    constraints: 'Read product count (−1 to 100), then a quantity and unit price per product (−1 to 1000).',
    rules:
      'Reject count < 1, quantity < 1 or price < 0 with only Invalid. Sum quantity × price. At subtotal ≥ 1000 subtract 10% rounded down to a whole unit. Print Subtotal: N, Discount: N and Total: N on separate lines.',
    hint: 'Accumulate each line before calculating a single discount. An invalid line should invalidate the entire receipt.',
    practice: 'Keep validation separate from receipt formatting.',
    inputs: [
      [2, 2, 450, 1, 100],
      [0],
      [-1],
      [1, 1, 999],
      [1, 1, 1009],
      [1, 0, 0],
      [2, 1, -1, 3, 40],
      [2, 2, 50, -1, 3],
      [1, 2, 0],
      [100, ...Array(200).fill(1000)],
    ],
    evaluate: ([n, ...data]) => {
      let sum = 0;
      if (n < 1) return 'Invalid';
      for (let i = 0; i < data.length; i += 2) {
        if (data[i] < 1 || data[i + 1] < 0) return 'Invalid';
        sum += data[i] * data[i + 1];
      }
      const d = sum >= 1000 ? Math.floor(sum / 10) : 0;
      return 'Subtotal: ' + sum + '\nDiscount: ' + d + '\nTotal: ' + (sum - d);
    },
  },
  13: {
    title: 'Refactor a Payroll Calculator',
    objective: 'Remove repeated pay calculations from two payslips.',
    constraints: 'Read hours for worker A, hours for worker B (0–80), then hourly rate (1–1000).',
    rules:
      'The legacy calculation pays every hour at the base rate. Extract one reusable helper and fix overtime. Hours beyond 40 pay double. Print combined pay as one integer.',
    hint: 'Trace 41 hours. Only the final hour has the extra rate.',
    practice: 'Keep input and printing outside the helper. Code organization is advisory.',
    inputs: [
      [42, 30, 10],
      [0, 0, 1],
      [40, 40, 40],
      [41, 39, 3],
      [80, 80, 1000],
      [1, 50, 1],
      [40, 41, 2],
      [39, 39, 8],
      [60, 0, 7],
    ],
    evaluate: ([a, b, r]) => (a + b + Math.max(0, a - 40) + Math.max(0, b - 40)) * r,
  },
  15: {
    title: 'Employee Payroll Report',
    objective: 'Summarize a payroll batch and flag higher earners.',
    constraints: 'Read employee count (0–100), then each employee’s hours and hourly rate (0–1000).',
    rules:
      'Pay = hours × rate, with no overtime this cycle. Count employees earning at least 5000. Print Employees: N, Payroll: N and At threshold: N on separate lines.',
    hint: 'Keep two totals. One increases by an amount, the other by one.',
    practice: 'Separate the pay policy from the report and handle an empty batch.',
    inputs: [
      [2, 40, 125, 12, 90],
      [0],
      [1, 0, 0],
      [1, 1, 1000],
      [1, 5, 1000],
      [1, 9, 556],
      [2, 5, 999, 0, 3],
      [3, 4, 5, 6, 7, 8, 9],
      [100, ...Array(200).fill(1000)],
    ],
    evaluate: ([n, ...a]) => {
      const pay = Array.from({ length: n }, (_, i) => a[i * 2] * a[i * 2 + 1]);
      return (
        'Employees: ' +
        n +
        '\nPayroll: ' +
        pay.reduce((x, y) => x + y, 0) +
        '\nAt threshold: ' +
        pay.filter((p) => p >= 5000).length
      );
    },
  },
  16: {
    title: 'Product Pricing Rules',
    objective: 'Implement the pricing behavior of a product.',
    constraints: 'Read price, stock and requested quantity (0–1000).',
    rules:
      'Print Unavailable if quantity is zero or exceeds stock. Otherwise print price × quantity with a flat 50 reduction for 10 or more units, never below zero.',
    hint: 'Check availability before calculating a discount. What if the discount exceeds the price?',
    practice: 'Define one method for a valid purchase, ready to move into a Product object.',
    inputs: [
      [20, 12, 10],
      [5, 10, 11],
      [0, 12, 11],
      [1, 0, 0],
      [2, 12, 10],
      [6, 9, 9],
      [1000, 1000, 1000],
      [3, 9, 0],
      [5, 10, 10],
    ],
    evaluate: ([price, stock, n]) => (!n || n > stock ? 'Unavailable' : Math.max(0, price * n - (n >= 10 ? 50 : 0))),
  },
  19: {
    title: 'Find Duplicate Product Codes',
    objective: 'Count extra records in an imported catalog.',
    constraints: 'Read record count (0–100) followed by numeric codes (0–999).',
    rules:
      'Print the number of occurrences after the first occurrence of each code. Three identical entries contribute two.',
    hint: 'Ask whether this code appeared earlier. Stop counting for this position after the first match.',
    practice: 'Compare a scan of earlier entries with a lookup table.',
    inputs: batches,
    evaluate: ([n, ...data]) => n - new Set(data).size,
  },
  20: {
    title: 'Browser History Processor',
    objective: 'Build a history stack.',
    constraints: operations,
    rules: 'Positive IDs add visits. Zero removes the most recent visit. ' + log,
    hint: 'Use a size counter. The most recent item sits one index before it.',
    practice: 'Check for an empty stack before reading an index.',
    inputs: commands,
    evaluate: (a) => processEvents(a, false),
  },
  22: {
    title: 'Customer Support Queue',
    objective: 'Serve customers in arrival order.',
    constraints: operations,
    rules: 'Positive IDs join the line. Zero serves the oldest waiting ID. ' + log,
    hint: 'Keep a separate index for the next arrival and the next customer to serve.',
    practice: 'Avoid shifting the whole line after a removal. Explain the time cost of one operation.',
    inputs: commands,
    evaluate: (a) => processEvents(a, true),
  },
  26: {
    title: 'Transaction Data Converter',
    objective: 'Convert a legacy transaction into a fixed JSON contract.',
    constraints: 'Read an integer ID (−1 to 9999) and integer amount in cents (−1 to 100000).',
    rules:
      'If ID < 1 or cents < 0 print Invalid. Otherwise print {"id":N,"cents":N} with the two input numbers, no extra spaces.',
    hint: 'Keep cents as an integer. Check the quotation marks around each field name.',
    practice: 'Document units and field order before converting.',
    inputs: [
      [17, 205],
      [0, 0],
      [-1, 20],
      [1, -1],
      [1, 0],
      [9999, 100000],
      [4, 10],
      [100, 1],
      [3, 200],
    ],
    evaluate: ([id, cents]) => (id < 1 || cents < 0 ? 'Invalid' : JSON.stringify({ id, cents })),
  },
};

export function codeTask(language: Language, n: number) {
  const { title, objective, constraints, rules, practice, hint, inputs, evaluate } = coding[n];
  const [sample, ...hidden] = inputs.map((row) => ({ input: row.join('\n'), expected: String(evaluate(row)) }));
  const py = language === 'python',
    java = language === 'java';
  const comment = py ? '# ' : '// ';
  const instructions = [
    'CHALLENGE ' + (n + 5) + ' — ' + title,
    objective,
    'Input: ' + constraints + ' One integer per line.',
    rules,
    'Sample input:',
    sample.input,
    'Expected output:',
    sample.expected,
    'Practice: ' + practice,
  ]
    .join('\n')
    .split('\n')
    .map((s) => comment + s)
    .join('\n');
  const legacy =
    n === 13
      ? py
        ? '\na = int(input())\nb = int(input())\nrate = int(input())\nprint(a * rate + b * rate)'
        : '\n' +
          ['a', 'b', 'rate']
            .map((k) => 'int ' + k + ' = ' + (java ? 'input.nextInt()' : 'int.Parse(Console.ReadLine())') + ';')
            .join('\n') +
          '\n' +
          (java ? 'System.out.println' : 'Console.WriteLine') +
          '(a * rate + b * rate);'
      : '';
  const starterCode =
    instructions +
    '\n\n' +
    program(
      language,
      comment + 'TODO: ' + (legacy ? 'Refactor the legacy calculation.' : 'Implement your solution below.') + legacy,
      '',
      true,
    );
  return {
    title,
    statement: [objective, constraints, rules, practice].join(' '),
    starterCode,
    sample,
    hidden,
    hint,
    details: { objective, constraints, rules, practice, instructions },
  };
}
