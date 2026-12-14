export const languages = ['java', 'python', 'csharp'] as const;
export type Language = typeof languages[number];
export const names = { java: 'Java', python: 'Python', csharp: 'C#' };
const suffix = (n: number) => String(n).padStart(12, '0');
export const contentId = (language: Language, kind: number, n: number) =>
  'f0a1d00' + languages.indexOf(language) + '-51e8-4b7c-9e0' + kind + '-' + suffix(n);

export function challengeId(language: Language, n: number) {
  if (n > 5) return contentId(language, 1, n);
  return language === 'java' ? 'ea1f1a2a-2145-4a6e-a101-' + suffix(n)
    : '1b420001-51e8-4b7c-9e01-' + suffix(n + (language === 'csharp' ? 5 : 0));
}

export function program(language: Language, body: string, helper = '', scanner = false) {
  if (language === 'python') return (helper ? helper + '\n\n' : '') + body;
  const java = language === 'java';
  const indent = (code: string, spaces: number) => code.split('\n').map(line => ' '.repeat(spaces) + line).join('\n');
  const header = java ? (scanner ? 'import java.util.Scanner;\n\n' : '') + 'public class Main'
    : 'using System;\n\npublic class Program';
  const entry = java ? 'main(String[] args)' : 'Main(string[] args)';
  return header + ' {\n' + (helper ? indent(helper, 4) + '\n\n' : '') +
    '    public static void ' + entry + ' {\n' +
    (scanner && java ? '        Scanner input = new Scanner(System.in);\n' : '') +
    indent(body, 8) + '\n    }\n}';
}

type Example = { input: string; expected: string };
type Task = { title: string; objective: string; constraints: string; rules: string; practice: string; cases: Example[] };
type Values = number[] | string;
function tests(inputs: Values[], expected: (values: number[], text: string) => string | number) {
  return inputs.map(value => {
    const input = typeof value === 'string' ? value : value.join('\n');
    return { input, expected: String(expected(typeof value === 'string' ? [] : value, input)) };
  });
}
const series = (values: number[]) => [values.length, ...values];
const batch = Array.from({ length: 100 }, (_, i) => i * 7 % 121);
const transactions = [[100,-20,0,50], [], [0], [-5,-2], [7], [1,1,1], [0,-1,1], [-100000,100000], batch].map(series);

function tasks(language: Language): Task[] {
  const greeting = 'Hello, ' + names[language] + '!';
  return [
    {
      title: 'Hello, Developer', objective: 'Print a startup message for a developer console.',
      constraints: 'No input.', rules: 'Print exactly "' + greeting + '" on one line.',
      practice: 'Use the standard output function for this language.',
      cases: [{ input: '', expected: greeting }],
    },
    {
      title: 'Add Two Numbers', objective: 'Combine two signed account adjustments.',
      constraints: 'Two integers from -100000 to 100000.', rules: 'Print their sum as one integer.',
      practice: 'Read both values from standard input and give them descriptive names.',
      cases: tests([[3,4],[-8,12],[0,0],[-6,-9],[14,-14],[100000,100000],[-100000,1],[2,8],[17,0]], ([a,b]) => a + b),
    },
    {
      title: 'Even or Odd', objective: 'Classify an integer by its parity.',
      constraints: 'One integer from -100000 to 100000.', rules: 'Print Even if it is divisible by two. Otherwise print Odd.',
      practice: 'Check zero and negative values as well as positive values.',
      cases: tests([[8],[7],[0],[-1],[-20],[1],[99999],[-100000],[22]], ([n]) => n % 2 ? 'Odd' : 'Even'),
    },
    {
      title: 'Sum from 1 to N', objective: 'Accumulate a running total over a range.',
      constraints: 'One integer N from 1 to 1000.', rules: 'Print the sum of all integers from 1 through N, including N.',
      practice: 'Practice a loop with a running total. Check its first and last iterations.',
      cases: tests([[5],[10],[1],[2],[3],[11],[100],[999],[1000]], ([n]) => n * (n + 1) / 2),
    },
    {
      title: 'Reverse a Word', objective: 'Reverse a product identifier.',
      constraints: 'One word of 1 to 100 ASCII letters or digits.', rules: 'Print the characters in reverse order. Preserve capitalization.',
      practice: 'Test a single character, repeated letters and mixed case.',
      cases: tests(['code','level','Java','x','ab','aB1','aabb','AZ09','robot','a'.repeat(99) + 'Z'], (_, s) => [...s].reverse().join('')),
    },
    {
      title: 'Order Total', objective: 'Calculate a line item on an invoice.',
      constraints: 'Quantity (0 to 1000), then unit price (0 to 100000). Both are integers.',
      rules: 'Print the total price in whole currency units before discounts.',
      practice: 'Keep quantity and price in separate, clearly named variables.',
      cases: tests([[3,150],[0,19],[1,250],[500,0],[2,25],[5,4],[1000,100000],[12,12],[17,99]], ([q,p]) => q * p),
    },
    {
      title: 'Inventory Packaging', objective: 'Plan how many complete boxes can be shipped.',
      constraints: 'Item count (0 to 100000), then capacity per box (1 to 1000). Both are integers.',
      rules: 'Print X boxes, Y remaining with integer counts. Use boxes even for one box.',
      practice: 'Use integer division and remainder. Check an exact fit and a partial box.',
      cases: tests([[27,5],[0,1],[3,5],[5,5],[6,5],[100,10],[99,1],[100000,999],[42,8],[20,11]],
        ([n,k]) => Math.floor(n/k) + ' boxes, ' + n%k + ' remaining'),
    },
    {
      title: 'Shipping Eligibility', objective: 'Decide whether an order qualifies for free shipping.',
      constraints: 'One integer order total from 0 to 100000.',
      rules: 'Print Free Shipping for orders of 1000 or more. Otherwise print Standard Shipping.',
      practice: 'Check the exact threshold and the values on each side.',
      cases: tests([[1200],[500],[1000],[999],[1001],[0],[100000],[1],[850],[3000]], ([n]) => n >= 1000 ? 'Free Shipping' : 'Standard Shipping'),
    },
    {
      title: 'Successful Transactions', objective: 'Count successful payments in a batch.',
      constraints: 'Count N (0 to 100), then N integer amounts from -100000 to 100000.',
      rules: 'Print the number of strictly positive amounts. Ignore zero and negative amounts.',
      practice: 'Count transactions independently of their monetary value.',
      cases: tests(transactions, ([, ...values]) => values.filter(v => v > 0).length),
    },
    {
      title: 'Discount Calculator', objective: 'Apply a 10% discount using a reusable function.',
      constraints: 'One integer price from 0 to 100000 in multiples of 10.',
      rules: 'Return the discounted price from a helper and print it as a whole number.',
      practice: 'Keep input and printing separate from the calculation. Use integer arithmetic.',
      cases: tests([[1000],[0],[10],[20],[100],[250],[990],[12340],[99990],[100000]], ([n]) => n * 9 / 10),
    },
    {
      title: 'Product Code Analyzer', objective: 'Count uppercase letters in a product code.',
      constraints: 'One code of 1 to 100 ASCII letters, digits or hyphens.',
      rules: 'Print how many characters are in the range A through Z.',
      practice: 'Inspect each character once. Leave the original code unchanged.',
      cases: tests(['AB12CD','-','abc','AZ','Z9-a','0a1B','ABCD','AaA','xXxX','A'.repeat(100)], (_, s) => s.match(/[A-Z]/g)?.length ?? 0),
    },
    {
      title: 'Highest Recorded Score', objective: 'Find the best result from a collection.',
      constraints: 'Count N (1 to 100), then N integer scores from -1000 to 1000.',
      rules: 'Store the scores in an array or list. Print the largest score once, including when all scores are negative.',
      practice: 'Avoid sorting the collection to find a single value.',
      cases: tests([[78,95,82,90],[0],[-8,-2,-4],[1000,-1000],[5,5,5],[1,2,3],[3,2,1],[-1000],[7,9,9,2],batch].map(series), ([, ...values]) => Math.max(...values)),
    },
    {
      title: 'Sales Target Report', objective: 'Count how many stores met a daily target.',
      constraints: 'Count N (0 to 100), then N integer sales totals from 0 to 100000.',
      rules: 'Store the totals in an array or list. Print the number of stores with sales of at least 100.',
      practice: 'Use a descriptive name for the threshold and a single pass over the data.',
      cases: tests([[80,100,130,95,120],[],[100],[99],[101],[0,99,100],[100,100,100],[101,999,100000],[0,0],batch].map(series),
        ([, ...values]) => values.filter(v => v >= 100).length),
    },
    {
      title: 'Debug the Stock Validator', objective: 'Repair a boundary bug in the supplied stock check.',
      constraints: 'Stock available (0 to 100000), then requested quantity (1 to 100000). Both are integers.',
      rules: 'Print Approved when the entire request can be filled, including an exact match. Otherwise print Rejected.',
      practice: 'Trace the existing condition and change only the faulty decision.',
      cases: tests([[10,10],[0,1],[1,1],[1,2],[2,1],[20,21],[20,19],[100000,100000],[100000,99999],[5,25]],
        ([stock,requested]) => requested <= stock ? 'Approved' : 'Rejected'),
    },
    {
      title: 'Inventory Management System', objective: 'Build a console report for a warehouse stock count.',
      constraints: 'Integer product count N (1 to 100), then N integer quantities (0 to 100000). Invalid values may be supplied.',
      rules: 'If the count or any quantity is outside these ranges, print only Invalid Input and stop. Otherwise print the four lines shown below. Low stock means 1 through 4 units. Out of stock means exactly 0. Include all quantities in total stock.',
      practice: 'Validate before printing. Store quantities in an array or list and organize calculations into reusable helpers.',
      cases: tests([[5,10,3,0,8,2],[0],[-1],[101],[1,0],[1,4],[1,5],[1,-1],[2,1,100001],[3,0,0,0],[3,1,2,4],
        [4,0,4,5,100000],[4,10,8,-1,2],series(batch),series(Array(100).fill(100000))], ([n,...values]) => {
        if (n < 1 || n > 100 || values.some(v => v < 0 || v > 100000)) return 'Invalid Input';
        return ['Total Products: ' + n, 'Total Stock: ' + values.reduce((a,b) => a + b, 0),
          'Low Stock: ' + values.filter(v => v > 0 && v < 5).length, 'Out of Stock: ' + values.filter(v => v === 0).length].join('\n');
      }),
    },
  ];
}

function starter(language: Language, sequence: number) {
  const python = language === 'python';
  const todo = (python ? '#' : '//') + (sequence === 14 ? ' TODO: Fix the condition below.' : ' TODO: Implement your solution below.');
  if (sequence !== 14) return program(language, todo, '', sequence !== 1);
  if (python) return todo + '\nstock = int(input())\nrequested = int(input())\nif requested < stock:\n    print("Approved")\nelse:\n    print("Rejected")';
  const read = language === 'java' ? 'input.nextInt()' : 'int.Parse(Console.ReadLine())';
  const print = language === 'java' ? 'System.out.println' : 'Console.WriteLine';
  return program(language, [todo, 'int stock = ' + read + ';', 'int requested = ' + read + ';',
    'if (requested < stock) {', '    ' + print + '("Approved");', '} else {', '    ' + print + '("Rejected");', '}'].join('\n'), '', true);
}

export const challenges = languages.flatMap(language => tasks(language).map((task, index) => {
  const sequence = index + 1;
  const [sample, ...hidden] = task.cases;
  const constraints = task.constraints + (sequence === 1 ? '' : ' Enter one value per line.');
  const statement = [task.objective, constraints, task.rules, task.practice].join(' ');
  const lines = ['CHALLENGE ' + String(sequence).padStart(2, '0') + ' — ' + task.title, task.objective,
    'Input: ' + constraints, 'Rules: ' + task.rules, 'Sample input:', sample.input || '(no input)',
    'Expected output:', sample.expected, 'Practice: ' + task.practice, 'Use meaningful names. Print only the requested output.'];
  const instructions = lines.join('\n').split('\n').map(line => (language === 'python' ? '# ' : '// ') + line).join('\n');
  return {
    id: challengeId(language, sequence), language, sequence, title: task.title, statement,
    difficulty: sequence <= 6 ? 'beginner' : sequence <= 12 ? 'intermediate' : 'applied',
    starterCode: instructions + '\n\n' + starter(language, sequence), sample, hidden,
    details: { objective: task.objective, constraints, rules: task.rules, practice: task.practice, instructions },
  };
}));
