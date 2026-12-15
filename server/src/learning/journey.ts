import { questionSupport } from './question-support';
import { challenges, languages } from './fundamentals-v1/challenges';
import { lessons } from './fundamentals-v1/lessons';

type Unit = typeof lessons[number];

export function milestones(lessonIds: string[], challengeIds: string[]) {
  const read = new Set(lessonIds), solved = new Set(challengeIds);
  return Object.fromEntries(languages.map(language => {
    const lessonCount = lessons.filter(l => l.language === language && read.has(l.id)).length;
    const passed = challenges.filter(c => c.language === language && solved.has(c.id));
    return [language, { lessonCount, challengeCount: passed.length, project: passed.some(c => c.sequence === 15) }];
  }));
}

// Choices and recaps follow the three prompts in each published lesson.
function choices(unit: Unit) {
  const entry = unit.language === 'python' ? 'The first print call' : unit.language === 'java' ? 'main' : 'Main';
  return [
    [[entry, 'The comment', 'The second print call'], ['No', 'Yes', 'Only on the first line'], ['To print two lines', 'To declare two variables', 'To read two inputs']],
    [['Assign a value', 'Test equality', 'Display a value'], ['2', '1', '0'], ['A string', 'An integer', 'A Boolean']],
    [['500 credits remain', '80 credits remain', 'Nothing remains'], ['3', '4', '5'], ['To group the cost clearly', 'To turn the price into text', 'To round the result']],
    [['Warning', 'Normal', 'Nothing prints'], ['Normal', 'Warning', 'Both messages'], ['>=', '>', '<']],
    [['8 labels', '4 labels', '12 labels'], ['Keep the running total', 'Reset every cycle', 'Skip the first cycle'], ['4, 8 and 12 on separate lines', 'Only 12', 'Three lines of 4']],
    [['A local name in a definition', 'A console message', 'A global constant'], ['Control returns to the caller', 'The function always repeats', 'The next line in the function runs'], ['Use equal values', 'Use two different durations', 'Use a negative elapsed time']],
    [['K', '7', '2'], ['3', '4', '2'], ['Case can distinguish labels', 'Uppercase characters take two positions', 'It changes the length']],
    [['The second', 'The first', 'The last'], ['No', 'Yes, by one', 'Only for numbers'], ['The loop runs zero times', 'It visits index zero once', 'The loop never stops']],
    [['0, 1 and 2', '2, 3 and 4', '5, 6 and 7'], ['A change breaks earlier behavior', 'A new feature', 'A successful test'], ['To know which inputs and outputs to handle', 'To avoid boundary tests', 'To choose a file name']],
    [['Late: 2', 'Late: 1', 'Review'], ['Review', 'Late: 0', 'Late: 1'], ['To test and change the rule in one place', 'To print each reading twice', 'To avoid storing input']],
  ][unit.sequence - 1];
}

export function activities(unit: Unit) {
  const { checks, code, trace, output } = unit.details;
  const answers = choices(unit);
  const questions = checks.map(([prompt, explanation], i) => {
    const correct = (unit.sequence + i * 2) % 3;
    const options = [...answers[i]];
    options.splice(correct, 0, options.shift()!);
    return { prompt, explanation, options, correct, ...questionSupport(unit.language, unit.sequence, i) };
  });
  const python = unit.language === 'python';
  const lines = code.split('\n');
  // Offsets count from the first body comment, independent of imports and helper declarations.
  const start = lines.findIndex(line => line.trim().startsWith(python ? '#' : '//')) + 1;
  type Frame = [offset: number, state: string, printed?: string];
  const steps: Frame[][] = [
    [[0,'Start'],[1,'First message','Catalog'],[2,'Second message',output]],
    [[1,python ? 'group_size = 6' : 'groupSize = 6'],[2,'6 + 1 = 7'],[3,python ? 'seats_needed = 7' : 'seatsNeeded = 7',output]],
    [[1,'credit = 500'],[3,'3 × 80 = 240'],[4,'remaining = 260',output]],
    [[1,'temperature = 30'],[2,'30 < 18 or 30 > 30 → false'],[5,'else',output]],
    [[1,'labels = 0'],[3,'labels = 4 → 8 → 12'],[python ? 4 : 5,'labels = 12',output]],
    [[1,'duration = 45, elapsed = 12'],[1,'45 − 12 = 33','33'],[2,'30 − 20 = 10',output]],
    [[1,'label = R7K2'],[2,'index 0 → R','R'],[3,'length = 4',output]],
    [[1,'delays = [2, 8, 3]'],[2,'delays = [2, 4, 3]'],[4,'i = 0 → 1 → 2',output]],
    [[1,'size = 6'],[2,'6 < 1 or 6 > 6 → false'],[5,'else',output]],
    [[3,'times = [30, 42]'],[python ? 10 : 11,'late = 1'],[python ? 12 : 15,'valid → true',output]],
  ];
  const frames = steps[unit.sequence - 1].map(([offset, state, printed], i) =>
    ({ line: start + offset, state, output: printed ?? '', explanation: trace[i] }));
  return { frames, questions };
}

const hints = [
  'Compare the punctuation and capital letters in the greeting with the example.',
  'Try two different adjustments. What should happen when one of them is negative?',
  'Think about the remainder after dividing an even number by two. Try zero as well.',
  'Trace the loop for a range with just one number. Does it include the end?',
  'Mark the last character of a short word. Which position should you visit next?',
  'Imagine buying only one item. How should the price change for three?',
  'Try a shipment smaller than one box. What should be left over?',
  'Try an order of exactly 1,000. Which side of the shipping rule includes it?',
  'Trace a deposit, a refund and a zero amount. Which ones increase the count?',
  'For a price of 100, distinguish the discount from the amount the customer pays.',
  'Compare how your rule treats A, Z, a and a digit.',
  'Try a batch where every score is negative. Is the starting value a recorded score?',
  'Test a store exactly at the target. Should it count?',
  'Imagine the last item on the shelf is requested. Can the order be filled?',
  'Trace quantities of 0, 4 and 5. Can one product end up in two categories?',
];
export const practiceHints = new Map(challenges.map(task => [task.id, hints[task.sequence - 1]]));
