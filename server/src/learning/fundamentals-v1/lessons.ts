import { challengeId, contentId, languages, names, program, type Language } from './challenges';

type Lesson = {
  title: string; objective: string; scenario: string; concept: string;
  syntax: string; code: string; input?: string; output: string; trace: string[];
  mistake: string; practice: string; checks: [string, string][]; exercises: number[];
};

function track(language: Language): Lesson[] {
  const python = language === 'python', java = language === 'java';
  const select = (j: string, p: string, c: string) => java ? j : python ? p : c;
  const say = select('System.out.println', 'print', 'Console.WriteLine');
  const read = select('input.nextInt()', 'int(input())', 'int.Parse(Console.ReadLine())');
  const comment = python ? '# ' : '// ';
  const example = (note: string, body: string, helper = '', scanner = false) =>
    program(language, comment + note + '\n' + body, helper, scanner);
  const print = (value: string) => say + '(' + value + ')' + (python ? '' : ';');
  const each = (n: string) => python ? 'for i in range(' + n + '):' : 'for (int i = 0; i < ' + n + '; i++) {';
  const end = python ? '' : '\n}';
  const functionName = select('minutesLeft','minutes_left','MinutesLeft');
  const length = select('label.length()', 'len(label)', 'label.Length');
  const char = java ? 'label.charAt(0)' : 'label[0]';
  const count = select('delays.length', 'len(delays)', 'delays.Length');
  const helper = select('isLate','is_late','IsLate');
  return [
    {
      title: 'Your first ' + names[language] + ' program', objective: 'Identify the entry point and predict exactly what two output statements display.',
      scenario: 'A deployment console prints a service name and its status. An operator needs both lines in a predictable order.',
      concept: 'Source code describes actions. Execution starts at the entry point and normally moves down one statement at a time. A string literal holds text between quotation marks. Printing sends that text to standard output, the stream that CodeIT compares with the expected result.',
      syntax: select('Main.java contains class Main. The public static void main method starts the program. System.out.println writes one line. End each statement with a semicolon.',
        'In main.py the first top-level statement runs first. print writes a line. Use spaces only when nesting statements in a block.',
        'Program.cs imports System so Console is available. Main is the entry method in this example. Console.WriteLine writes a line. End each statement with a semicolon.'),
      code: example('Report the service before its state.', print('"Catalog"') + '\n' + print('"Ready"')),
      output: 'Catalog\nReady', trace: ['The comment documents the reason for the order. It produces no output.', 'The first call prints Catalog and moves to a new line.', 'The second call prints Ready on that line.'],
      mistake: 'Printing extra instructions such as Result before a value changes the output. Even an extra label can break an exact comparison.',
      practice: 'Keep messages consistent. Write comments with ' + comment.trim() + ' when they explain a decision. Try swapping the two calls and predict the result first.',
      checks: [['Where does execution begin in this program?', python ? 'The first top-level print call. The comment is ignored.' : 'Execution enters ' + (java ? 'main' : 'Main') + ' before the first print call.'],
        ['Will the quotation marks around Catalog appear in the console?', 'No. They mark the boundaries of a string literal.'], ['Why does the program use separate print calls for Catalog and Ready?', 'Each call adds a line break, so the operator sees two distinct lines.']], exercises: [1],
    },
    {
      title: 'Variables, types and clear names', objective: 'Read an integer, store it under a descriptive name and distinguish a number from text.',
      scenario: 'A ticket desk receives a group size and reserves one additional seat for a guide.',
      concept: 'A variable associates a name with a value. The type determines which operations make sense. Whole numbers count seats, text stores names, and a Boolean records a yes-or-no decision. Standard input supplies the values when the program runs.',
      syntax: select('Import Scanner and create it once for System.in. nextInt() reads a whole number. Declare an int before using it. Use camelCase for local names and PascalCase for classes.',
        'input() reads a line as text. int(...) converts a whole-number string. Assign with = and use snake_case for local names. Class names use PascalCase.',
        'Console.ReadLine() reads text. int.Parse converts a valid whole number to int. Use camelCase for local names and PascalCase for classes.'),
      code: example('Reserve one place for the guide.', python ? 'group_size = int(input())\nseats_needed = group_size + 1\nprint(seats_needed)' :
        'int groupSize = ' + read + ';\nint seatsNeeded = groupSize + 1;\n' + print('seatsNeeded'), '', true),
      input: '6', output: '7', trace: ['The program waits for one whole number.', 'The input 6 becomes the group size.', 'Adding one creates a separate result, leaving the original count unchanged.'],
      mistake: 'Text and numbers behave differently. In particular, joining the text "6" and "1" produces "61". Convert numeric input before doing arithmetic.',
      practice: 'Include the unit in each name and keep input, calculation and output on separate lines. Check the case of a single visitor.',
      checks: [['What does the = symbol do in the seat calculation?', 'It assigns the result of the right-hand expression to the name on the left.'], ['How many seats does the program reserve for one visitor and the guide?', 'Two seats, one visitor and one guide.'], ['Which data type should store a visitor’s full name?', 'A string preserves letters, spaces and leading zeros.']], exercises: [2],
    },
    {
      title: 'Arithmetic and expressions', objective: 'Evaluate a multi-step expression and explain the difference between a whole quotient and a remainder.',
      scenario: 'A café calculates how much credit remains after a customer buys several meals.',
      concept: 'An expression combines values and operators. Multiplication and division bind before addition and subtraction. Parentheses make an intended grouping explicit. For nonnegative integers, the whole quotient counts complete groups and the remainder counts leftovers.',
      syntax: python ? 'Use * for multiplication, / for true division, // for floor division and % for remainder. For example, 17 // 5 gives 3 and 17 % 5 gives 2.' :
        'Use * for multiplication. With integer operands, 17 / 5 gives 3 and 17 % 5 gives 2. Integer division truncates toward zero.',
      code: example('Prices are in whole credits.', python ? 'credit = 500\nmeals = 3\nremaining = credit - (meals * 80)\nprint(remaining)' :
        'int credit = 500;\nint meals = 3;\nint remaining = credit - (meals * 80);\n' + print('remaining')),
      output: '260', trace: ['Start with 500 credits.', 'Three meals at 80 cost 240 credits.', 'Subtract 240 once to obtain 260.'],
      mistake: 'Dividing by zero is undefined. Check the divisor first if zero is possible. Avoid rounding intermediate money calculations.',
      practice: 'Represent amounts as integers in one agreed unit. Keep the formula short enough to check by hand.',
      checks: [['How much credit remains when no meals are purchased?', 'The entire 500 remains.'], ['What is the value of 23 % 5?', '3, because four whole groups use 20.'], ['Why put parentheses around the meal cost in the balance calculation?', 'They communicate the business calculation even when precedence already gives the same result.']], exercises: [6,7],
    },
    {
      title: 'Decisions and Boolean logic', objective: 'Write mutually exclusive branches and test both sides of a boundary.',
      scenario: 'A monitoring service raises a warning when a room is outside its safe temperature range.',
      concept: 'A comparison produces a Boolean value. An if branch runs when the condition is true. The else branch covers the remaining inputs. A logical OR accepts either condition, while AND requires both.',
      syntax: python ? 'Use if, a colon and four spaces for each block. Combine comparisons with and or or. Compare with == and assign with =.' :
        'Place the condition in parentheses and group each branch with braces. Use || for OR, && for AND, and == for equality.',
      code: example('The endpoints are permitted.', python ? 'temperature = 30\nif temperature < 18 or temperature > 30:\n    print("Warning")\nelse:\n    print("Normal")' :
        'int temperature = 30;\nif (temperature < 18 || temperature > 30) {\n    ' + print('"Warning"') + '\n} else {\n    ' + print('"Normal"') + '\n}'),
      output: 'Normal', trace: ['30 is not less than 18.', '30 is equal to the upper limit, so the second comparison is false too.', 'Both comparisons are false. The program takes the else branch.'],
      mistake: 'Using AND for two disjoint limits would require a temperature below 18 and above 30 at the same time.',
      practice: 'Write a small table of inputs just below, exactly at and just above each limit before implementing a rule.',
      checks: [['What will the monitor print when the temperature is 17?', 'The lower limit check triggers Warning.'], ['What will the monitor print when the temperature is exactly 18?', 'Normal. A strict comparison excludes equality.'], ['Which operator should compare the temperature to 18 if the minimum is included?', 'Greater than or equal to (>=) includes the boundary itself.']], exercises: [3,8],
    },
    {
      title: 'Loops and running totals', objective: 'Trace a counter and an accumulator through a fixed number of iterations.',
      scenario: 'A warehouse printer produces four labels during each of three print cycles.',
      concept: 'A loop repeats a block. A counter tracks progress. An accumulator stores a running result across iterations. Use a counted loop for a known number of repetitions and a while loop when a condition determines the end.',
      syntax: python ? 'range(3) produces 0, 1 and 2. The stop value is excluded. Indent the repeated body and move the final output back to the outer level.' :
        'A for loop has initialization, a continuation test and an update. i++ advances one step after each pass. The braces contain only the repeated work.',
      code: example('Count the labels across all cycles.', (python ? 'labels = 0' : 'int labels = 0;') + '\n' + each('3') + '\n    labels += 4' + (python ? '' : ';') + end + '\n' + print('labels')),
      output: '12', trace: ['Before the loop the total is 0.', 'For indices 0, 1 and 2 the totals are 4, 8 and 12.', 'The loop stops at 3. The final total prints once.'],
      mistake: 'Resetting the total inside the loop loses previous work. Including the stop value adds an unwanted cycle.',
      practice: 'Choose a test with no iterations and a test with exactly one. Make sure every loop has a way to finish.',
      checks: [['How many labels will the printer produce in two cycles?', '8, because each adds four labels.'], ['Why should the label counter start at zero before the loop?', 'The total must survive each iteration.'], ['What will the console display if the program prints the total after each of three cycles?', 'You get three lines showing 4, 8 and 12.']], exercises: [4,9],
    },
    {
      title: python ? 'Reusable functions' : 'Reusable methods', objective: 'Define a helper with two parameters and use its return value.',
      scenario: 'A booking application calculates the time remaining in several appointments.',
      concept: 'A helper gives a name to a calculation. Parameters describe its inputs and arguments supply actual values at each call. Local names belong to the call. Returning a value lets the caller decide how to use it.',
      syntax: select('Use static int for a class method that returns a whole number. Specify each parameter type. Use a camelCase verb or descriptive calculation name.',
        'Define a function with def, parameters and a colon. Indent its body by four spaces. Use snake_case names and return the computed value.',
        'Declare a static method returning int. Give each parameter a type. Use PascalCase for method names and camelCase for parameters.'),
      code: example('The caller controls presentation.', print(functionName + '(45, 12)') + '\n' + print(functionName + '(30, 20)'),
        python ? 'def minutes_left(duration, elapsed):\n    return duration - elapsed' :
        'static int ' + functionName + '(int duration, int elapsed) {\n    return duration - elapsed;\n}'),
      output: '33\n10', trace: ['The first call binds duration to 45 and elapsed to 12.', 'The return expression yields 33 to the output statement.', 'The second call has its own values and returns 10.'],
      mistake: 'Printing inside a calculation can create duplicate output and leaves the caller without a usable return value.',
      practice: 'Give a helper one job. Keep console input outside so you can test the same logic with different arguments.',
      checks: [['What is a parameter in the appointment helper?', 'A local name in the definition, such as elapsed.'], ['What happens immediately after the helper executes return?', 'The current call ends, and execution resumes at its caller.'], ['Which duration and elapsed time would test an appointment ending right now?', 'Use equal duration and elapsed values. Expect zero.']], exercises: [10],
    },
    {
      title: 'Strings and character positions', objective: 'Measure a string and access a character by its zero-based index.',
      scenario: 'A routing system checks the first character and length of a delivery label.',
      concept: 'A string holds a sequence of characters. For the ASCII text in these exercises, positions start at zero. The last valid position is one less than the length. A loop can inspect one position at a time.',
      syntax: select('Use label.length() to count characters and label.charAt(i) to read a char. Compare a char with a single-quoted character. Use label.toUpperCase() to create an uppercase copy.',
        'Use len(label) to count characters and label[i] to read a character. A for loop can also visit the characters directly. label.upper() returns an uppercase copy.',
        'Use label.Length to count characters and label[i] to read a char. A single-quoted character is different from a string. label.ToUpper() creates an uppercase copy.'),
      code: example('The routing prefix is at position zero.', (python ? 'label = "R7K2"' : (java ? 'String' : 'string') + ' label = "R7K2";') +
        '\n' + print(char) + '\n' + print(length)),
      output: 'R\n4', trace: ['The label has four positions from 0 to 3.', 'The value at position 0 is R.', 'The length operation counts all letters and digits.'],
      mistake: 'Reading position 4 in a four-character label is out of range. Guard the first access if empty strings are permitted.',
      practice: 'Preserve the original identifier. Normalize case only when the specification explicitly calls for it.',
      checks: [['Which character is at index 2 of the delivery label?', 'K. The first two characters are at 0 and 1.'], ['What is the last valid index of the delivery label?', '3 for this four-character label.'], ['Why should the routing system preserve the capitalization of a label?', 'Two labels may differ only by case, and the original characters can carry meaning.']], exercises: [5,11],
    },
    {
      title: python ? 'Lists and indexed data' : 'Arrays and indexed data', objective: 'Create a collection, update one entry and visit each element exactly once.',
      scenario: 'A dispatch team corrects a delay measurement before publishing a route summary.',
      concept: 'Collections store related values under a single name. Indexes identify individual entries. Changing an entry affects subsequent reads. Iteration lets the same logic work over different collection sizes.',
      syntax: python ? 'Create a list with [2, 8, 3]. Use delays[i] to read or replace a value and len(delays) for its size. Start with [] and use delays.append(value) to grow a list from input.' :
        'Declare an int[] with initial values or allocate new int[n] after reading the count. Use delays[i] to read or replace an element. ' + count + ' gives the fixed size.',
      code: example('Replace the second reading before reporting.', (python ? 'delays = [2, 8, 3]\ndelays[1] = 4' :
        'int[] delays = {2, 8, 3};\ndelays[1] = 4;') + '\n' + each(count) + '\n    ' + print('delays[i]') + end),
      output: '2\n4\n3', trace: ['The original readings are 2, 8 and 3.', 'Index 1 changes from 8 to 4.', 'The loop visits positions 0, 1 and 2 in order.'],
      mistake: 'A length is a count, not a valid index. If a collection may be empty, handle that case before reading position zero.',
      practice: 'Use the collection length as the loop boundary. Avoid copying or sorting data when one scan answers the question.',
      checks: [['Which reading is replaced by the assignment to delays[1]?', 'The second element. Counting starts at zero.'], ['Does replacing the reading at index 1 increase the number of readings?', 'No. The collection still has three positions.'], ['How many times will the loop run when the collection is empty?', 'A loop from zero up to an exclusive length of zero executes no iterations.']], exercises: [12,13],
    },
    {
      title: 'Validation, debugging and tests', objective: 'Separate invalid input from valid business cases and design a boundary test.',
      scenario: 'An event registration desk accepts groups of one to six people. Other group sizes must be flagged.',
      concept: 'A contract defines permitted input and required output. Start by reproducing an error with the smallest failing input. Trace the branch that ran and compare its result with the contract. Replay earlier passing cases after the fix to guard against regressions.',
      syntax: python ? 'Read a whole number with int(input()). Use or between the two out-of-range checks and keep each branch indented.' :
        'Read one integer with ' + read + '. Use || to combine invalid conditions. Give each branch a single, explicit output.',
      code: example('Only groups of one through six fit.', python ?
        'size = int(input())\nif size < 1 or size > 6:\n    print("Review")\nelse:\n    print("Booked")' :
        'int size = ' + read + ';\nif (size < 1 || size > 6) {\n    ' + print('"Review"') + '\n} else {\n    ' + print('"Booked"') + '\n}', '', true),
      input: '6', output: 'Booked', trace: ['Read 6 and compare it with the lower limit.', 'It also satisfies the upper bound because 6 is allowed.', 'Repeat with 7. The output should change to Review.'],
      mistake: 'Testing only an ordinary value such as 3 can hide an incorrect comparison at 6. Test both endpoints and their neighbors.',
      practice: 'Write down the input, expected result and actual result before changing a condition. Remove temporary debug output before submission.',
      checks: [['Which three group sizes test the minimum booking boundary?', '0, 1 and 2 check just below, exactly at and just above the minimum.'], ['What is a regression in the booking program?', 'A change that breaks behavior that previously worked.'], ['Why check the input contract before writing the booking rules?', 'It tells you which invalid values must be handled and what output they require.']], exercises: [14],
    },
    {
      title: 'Build a console application', objective: 'Combine input, storage, validation, reusable logic and a final report.',
      scenario: 'A delivery team tracks two journey times. A late journey takes longer than 30 minutes. A negative time invalidates the report.',
      concept: 'Break a program into stages. Read the input, verify it, apply a business rule, then present the result. Delay output until the entire batch has been checked. This prevents a partial report from escaping when a later value is invalid.',
      syntax: 'Use ' + read + ' to collect each time. Store the values, then call ' + helper + ' for each valid reading. ' +
        (python ? 'The helper returns a Boolean. Keep the report outside the loop.' : 'Declare the comparison helper as static and print once after the loop.'),
      code: example('Publish a report only after checking both readings.', python ?
        'times = []\nfor i in range(2):\n    times.append(int(input()))\nvalid = True\nlate = 0\nfor minutes in times:\n    if minutes < 0:\n        valid = False\n    elif is_late(minutes):\n        late += 1\nif valid:\n    print("Late: " + str(late))\nelse:\n    print("Review")' :
        'int[] times = new int[2];\n' + each('2') + '\n    times[i] = ' + read + ';\n}\n' + (java ? 'boolean' : 'bool') +
        ' valid = true;\nint late = 0;\n' + each('2') + '\n    if (times[i] < 0) {\n        valid = false;\n    } else if (' + helper + '(times[i])) {\n        late++;\n    }\n}\nif (valid) {\n    ' + print('"Late: " + late') + '\n} else {\n    ' + print('"Review"') + '\n}',
        python ? 'def is_late(minutes):\n    return minutes > 30' :
        'static ' + (java ? 'boolean' : 'bool') + ' ' + helper + '(int minutes) {\n    return minutes > 30;\n}', true),
      input: '30\n42', output: 'Late: 1', trace: ['Store both journey times in order.', '30 meets the deadline. 42 is late, so the count increases once.', 'Both values are valid. Print the final count with its label.'],
      mistake: 'Resetting valid to true when a later reading is positive hides a previous error. Once invalid, the batch must stay invalid.',
      practice: 'Check a normal batch, a boundary batch and a batch with an invalid final reading. Keep calculations separate from report formatting.',
      checks: [['What will the report print for trips lasting 31 and 35 minutes?', 'Late: 2. Both times exceed 30.'], ['What will the report print for readings of −1 and 20 minutes?', 'Review. An earlier invalid value still matters.'], ['Why extract the late-trip comparison into a reusable helper?', 'A change in the deadline belongs in one place, and the rule can be checked independently.']], exercises: [15],
    },
  ];
}

export const lessons = languages.flatMap(language => track(language).map((unit, i) => {
  const sequence = i + 1;
  const id = sequence > 6 ? contentId(language, 2, sequence) : language === 'java'
    ? sequence === 1 ? '7d412583-d134-4c38-8c32-47116befd46e' : 'de1f1a2a-2145-4a6e-a101-' + String(sequence).padStart(12, '0')
    : '1b420002-51e8-4b7c-9e02-' + String(sequence + (language === 'csharp' ? 6 : 0)).padStart(12, '0');
  const { exercises, ...details } = unit;
  const content = [unit.objective, unit.scenario, unit.concept, unit.syntax, unit.code,
    unit.input && 'Input\n' + unit.input, 'Expected output\n' + unit.output, ...unit.trace, unit.mistake, unit.practice,
    ...unit.checks.map(pair => pair.join(' '))].filter(Boolean).join('\n\n');
  return { id, language, sequence, versionId: contentId(language, 3, sequence),
    moduleId: contentId(language, 4, 1), moduleTitle: names[language] + ' Applied Fundamentals',
    content, details, exercises: exercises.map(n => challengeId(language, n)) };
}));
