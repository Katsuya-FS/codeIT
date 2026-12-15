import { program, type Language } from './fundamentals-v1/challenges';

// Supplements the published version. Keep the original migration input and completion IDs stable.
type Documentation = {
  heading: string;
  explanation: string;
  languageNote: string;
  example: { code: string; output: string; explanation: string };
  correction: { before: string; after: string; why: string };
  exercise: string;
  solution: string;
  takeaway: string;
};

function articles(language: Language): Documentation[] {
  const python = language === 'python';
  const choose = (java: string, py: string, cs: string) => ({ java, python: py, csharp: cs })[language];
  const print = (expression: string) => choose('System.out.println', 'print', 'Console.WriteLine') +
    '(' + expression + ')' + (python ? '' : ';');
  const number = (name: string, value: string) => (python ? '' : 'int ') + name + ' = ' + value + (python ? '' : ';');
  const or = python ? 'or' : '||';
  const integerDivide = python ? '//' : '/';
  const size = choose('delays.length', 'len(delays)', 'delays.Length');
  const example = (body: string, output: string, explanation: string, helper = '') =>
    ({ code: program(language, body, helper), output, explanation });
  return [
    {
      heading: 'How a statement becomes a line of output',
      explanation: 'A statement gives the computer one instruction. A string literal represents text exactly as you wrote it between the quotes. When you send that string to the console, the quotes mark its boundaries and stay out of the output. Spaces inside those quotes do appear. This matters when another program checks your output character by character.',
      languageNote: choose(
        'In Main.java, the Main class groups the code. Execution starts in main. The word static lets Java call it without creating an object. The void keyword means it returns no value. A pair of braces encloses the statements and a semicolon ends each call.',
        'In main.py, Python starts at the top of the file. It ignores comments starting with #. At this level, align both print calls with the left edge. Parentheses enclose the value you pass to print.',
        'In Program.cs, using System makes Console available by its short name. The program here starts in the static Main method. Its void return type means the method finishes without handing back a value. Braces group the statements and semicolons end the calls.'),
      example: example(print('"2 + 3"') + '\n' + print('2 + 3'), '2 + 3\n5',
        'The first call displays five characters, including two spaces. The second evaluates the addition before displaying the result. Each call moves the cursor to the next line.'),
      correction: { before: print('Ready'), after: print('"Ready"'),
        why: 'Without quotes, the program looks for a name called Ready. This program never defines one. Use quotes for the message itself.' },
      exercise: 'Change the service name to Library. What would happen if the two output calls traded places?',
      solution: 'You would see Ready on the first line and Library on the second. The comment has no effect on the order.',
      takeaway: 'Trace statements in execution order. Check the characters, spaces and line breaks in each output call.',
    },
    {
      heading: 'Read a value, then decide what it means',
      explanation: 'Imagine a booking marked 006. If it is a group size, you can add a seat and get 7. If it is a booking code, losing the leading zeros may make it unusable. Choose a type by asking what operations the program needs. Assignment evaluates the expression on the right first, then stores the result under the name on the left.',
      languageNote: choose(
        'Scanner reads tokens from the input stream. nextInt() consumes a valid integer token. Use int for counts, String for identifiers and boolean for true or false. A local variable needs a value before its first read.',
        'input() returns a string even when the user enters digits. int(input()) converts valid integer text. Python binds names to values, so the value determines the type. Use descriptive names such as seats_needed.',
        'Console.ReadLine() reads a line as text. int.Parse converts valid whole-number text to an int. Use string for codes and bool for yes-or-no values. The example assumes the line contains a valid integer.'),
      example: example(number('adults', '2') + '\n' + number('guests', 'adults + 3') + '\n' + print('guests') + '\n' + print('adults'),
        '5\n2', 'The calculation reads adults without changing it. The two names let you report the group total and still refer to the original count.'),
      correction: { before: print('"6" + "1"'), after: print('6 + 1'),
        why: 'The first expression joins two strings into 61. With integer operands, the same operator adds the numbers and produces 7.' },
      exercise: 'A van needs one driver and one guide. Write the seat calculation for a group of four, keeping the original group size available.',
      solution: number(python ? 'seats_needed' : 'seatsNeeded', (python ? 'group_size' : 'groupSize') + ' + 2') + ' The result is 6.',
      takeaway: 'Use text for identifiers and numbers for quantities. Keep input, calculation and output separate so you can check each one.',
    },
    {
      heading: 'Choose the operation that answers the question',
      explanation: 'A multiplication answers “how much altogether?” Division answers “how many groups?” and the remainder tells you what is left. For 17 items packed five at a time, three full groups account for 15 items and two remain. You can check your calculation by multiplying the number of groups by the capacity and adding the remainder.',
      languageNote: choose(
        'Java evaluates int divided by int as an integer quotient. For positive operands, the fraction is discarded. Use a floating-point operand when you need a fractional result. The % operator gives the remainder.',
        'Python uses / for true division and // for floor division. For positive counts, // gives the number of complete groups. Use % to count leftovers. The divisor must be nonzero.',
        'In C#, dividing one int by another gives an integer quotient truncated toward zero. Use a floating-point operand when a fraction matters. The % operator gives the remainder.'),
      example: example(print('17 ' + integerDivide + ' 5') + '\n' + print('17 % 5'), '3\n2',
        'The same two numbers answer two different questions. Check the result by calculating 3 × 5 + 2, which recovers 17.'),
      correction: { before: 'credit - meals * 80 + 10', after: 'credit - (meals * 80 + 10)',
        why: 'If 10 is a fee, adding it after subtracting the meals puts money back. Group the full charge before subtracting it.' },
      exercise: 'A customer has 500 credits, buys four meals at 80 credits each and pays a single delivery fee of 10. What remains?',
      solution: 'Four meals cost 320. Add the fee once to get 330. The remaining balance is 500 − 330 = 170 credits.',
      takeaway: 'Write the calculation in units you can check. Use parentheses to keep related charges together.',
    },
    {
      heading: 'Translate an interval into a decision',
      explanation: 'Start with three cases on a number line. A temperature below 18 is too cold, one from 18 through 30 is acceptable, and one above 30 is too hot. The two outside cases lead to the same warning. Join them with OR, then let the other branch handle every acceptable temperature.',
      languageNote: choose(
        'Java comparisons produce boolean values. Combine alternatives with || and requirements with &&. Java skips the right side of || once the left side is true. Put the condition inside parentheses and each branch inside braces.',
        'Python uses or, and and not. A colon begins each branch and indentation determines which statements belong to it. Python skips the right side of or when the left side is already true.',
        'C# expects a bool condition. Use || for alternatives and && when both requirements must hold. Once the left side of || is true, C# skips the second test. Group each branch in braces.'),
      example: example(number('age', '12') + '\n' + (python
        ? 'if age >= 12:\n    print("Enter")\nelse:\n    print("Wait")'
        : 'if (age >= 12) {\n    ' + print('"Enter"') + '\n} else {\n    ' + print('"Wait"') + '\n}'),
        'Enter', 'The equality part of the comparison includes the twelfth birthday. An age of 11 would take the other branch.'),
      correction: { before: 'temperature < 18 ' + (python ? 'and' : '&&') + ' temperature > 30',
        after: 'temperature < 18 ' + or + ' temperature > 30',
        why: 'A single temperature cannot be below 18 and above 30 at once. Either extreme is enough to trigger the warning.' },
      exercise: 'Predict the output for 17, 18, 30 and 31. Which two tests would catch a change from > to >= at the upper limit?',
      solution: 'The results are Warning, Normal, Normal and Warning. Test 30 and 31 together. A change to >= incorrectly warns at 30.',
      takeaway: 'Decide whether the endpoints belong to the valid range, then test the values on both sides of each boundary.',
    },
    {
      heading: 'Keep the counter separate from the total',
      explanation: 'A loop repeats a block of code. The counter tells you which repetition you are on. An accumulator keeps the combined result of the repetitions already finished. Before any cycles run, zero labels exist. After each cycle the number of labels equals four times the number of completed cycles. Use that relationship to check your work.',
      languageNote: choose(
        'In a Java for loop, int i = 0 runs once. The test i < 3 runs before each pass and i++ runs after the body. The braces show exactly which instructions repeat.',
        'range(3) produces 0, 1 and 2. The stop value is excluded. Each pass assigns the next value to i and runs the indented block. Dedent the final print call to display a single total.',
        'In a C# for loop, int i = 0 initializes the counter. The condition i < 3 permits three passes. The update i++ runs after each pass. Put the final report outside the braces.'),
      example: example(number('total', '0') + '\n' + (python
        ? 'for i in range(1, 4):\n    total += i'
        : 'for (int i = 1; i < 4; i++) {\n    total += i;\n}') + '\n' + print('total'),
        '6', 'Here the amount added changes on each pass. Adding 1, then 2, then 3 gives running totals of 1, 3 and 6.'),
      correction: { before: python ? 'labels = 4' : 'labels = 4;', after: python ? 'labels += 4' : 'labels += 4;',
        why: 'Assigning 4 on every pass discards the earlier count. The update reads the old value, adds four and stores the new total.' },
      exercise: 'Change the label printer to five cycles of three labels. Trace the total after each pass and predict the result for zero cycles.',
      solution: 'The totals are 3, 6, 9, 12 and 15. With zero cycles the initial value remains 0.',
      takeaway: 'Initialize the total once, update it inside the loop and report it after the loop.',
    },
    {
      heading: 'Follow a value through a call',
      explanation: 'A parameter is a name in a definition. An argument is a value supplied by the caller. In the first call, 45 goes into duration and 12 goes into elapsed. The helper subtracts the second value from the first. Returning 33 gives control back to the caller, which can display the number or use it in another calculation.',
      languageNote: choose(
        'A Java method signature names the method and its parameters. The int before minutesLeft declares the return type. A static method in this class can be called directly from main. Each invocation has its own local variables.',
        'Define a function with def, a parameter list and a colon. Indent the body. Python runs the definition before the function can be called. A function that finishes without an explicit return gives its caller None.',
        'A C# method declares the type of its result before its name. The static MinutesLeft method can be called directly from Main. Each call gets fresh parameter values. Use return to send the result back.'),
      example: example(print(choose('doubleCount', 'double_count', 'DoubleCount') + '(4) + 1'), '9',
        'The helper returns 8. The caller adds one before printing, so the helper remains useful even when the final presentation changes.',
        python ? 'def double_count(count):\n    return count * 2' :
          'static int ' + choose('doubleCount', '', 'DoubleCount') + '(int count) {\n    return count * 2;\n}'),
      correction: { before: python ? 'return elapsed - duration' : 'return elapsed - duration;',
        after: python ? 'return duration - elapsed' : 'return duration - elapsed;',
        why: 'The order matters in subtraction. Reversing the operands gives −33 for a session with 33 minutes remaining.' },
      exercise: 'A session lasts 50 minutes. What does the helper return after 15, 50 and 55 minutes? Should a timer display the last result?',
      solution: 'It returns 35, 0 and −5. A countdown might stop at zero. An overtime report can use the negative result to show five minutes over.',
      takeaway: 'Give each helper one responsibility. Choose clear parameter names and test with different argument values.',
    },
    {
      heading: 'Find a character by its position',
      explanation: 'A string preserves the order of its characters. Draw four boxes for R7K2 and write 0, 1, 2 and 3 below them. The label has length four, yet the last box is numbered three. For a nonempty label, subtracting one from its length identifies the last position even when the label changes.',
      languageNote: choose(
        'Java uses label.length() for a string and label.charAt(i) to read a char. The parentheses in length() call a method. String values are immutable. Build a new string if you need a different label.',
        'Python uses len(label) to count positions and label[i] to read a one-character string. Negative indexes count from the end, so label[-1] reads the last character of a nonempty string. Strings are immutable.',
        'C# uses the Length property of a string and square brackets to read a char. Property access has no parentheses. Strings are immutable, so changing a label requires creating a new string.'),
      example: example(choose('String tag = "A09";', 'tag = "A09"', 'string tag = "A09";') + '\n' +
        print(choose('tag.charAt(tag.length() - 1)', 'tag[len(tag) - 1]', 'tag[tag.Length - 1]')),
        '9', 'The tag has three positions. The length calculation gives 3, subtracting one gives 2 and the character at position 2 is the digit 9.'),
      correction: { before: choose('label.charAt(label.length())', 'label[len(label)]', 'label[label.Length]'),
        after: choose('label.charAt(label.length() - 1)', 'label[len(label) - 1]', 'label[label.Length - 1]'),
        why: 'Using the length as an index goes one position too far. Check for an empty string first because it has no last character.' },
      exercise: 'For the label B003, identify the first character, the last character and the length. Why keep the digits as text?',
      solution: 'The first character is B, the last is 3 and the length is 4. Treating 003 as a number would lose the two leading zeros.',
      takeaway: 'Count from zero when reading a position. Check the length before accessing a character.',
    },
    {
      heading: 'Use one collection for related measurements',
      explanation: 'Separate names for every delay would force you to rewrite the program whenever a route gains a stop. A collection lets the same loop visit each reading. Its index selects a position, while the value stored there tells you the delay. A replacement changes one position without shifting the others.',
      languageNote: choose(
        'A Java int[] holds integers in a fixed number of slots. Use delays.length to read the size of the array. Unlike the String method length(), this field takes no parentheses. Assigning delays[1] = 4 updates the second slot.',
        'A Python list can grow with append. An indexed assignment replaces an existing element. Use len(delays) for the size. When positions do not matter, a loop can visit the values directly with for delay in delays.',
        'A C# int[] has a fixed Length. An initializer supplies the original values. Square brackets select a single slot for reading or writing. Use the array length to set the stopping condition.'),
      example: example((python ? 'delays = [2, 8, 3]' : 'int[] delays = {2, 8, 3};') + '\n' +
        print('delays[0] + delays[2]'), '5', 'The expression reads the first and third measurements. Adding their values gives 2 + 3. Reading those slots leaves the collection unchanged.'),
      correction: { before: python ? 'range(len(delays) + 1)' : 'i <= ' + size, after: python ? 'range(len(delays))' : 'i < ' + size,
        why: 'The extra step attempts to read position three in a collection with only three entries. Stop before the length.' },
      exercise: 'After the correction to the second reading, compute the total delay. How would you find the largest delay without sorting?',
      solution: 'The total is 2 + 4 + 3 = 9. For a nonempty collection, start with its first value and replace the current maximum whenever you see a larger value. The maximum is 4.',
      takeaway: 'Distinguish the position from its value. Use the collection size to visit every valid position exactly once.',
    },
    {
      heading: 'Turn a rule into a set of tests',
      explanation: 'Write the expected behavior before running the code. For bookings of one through six people, the valid endpoints are 1 and 6. Their nearest invalid neighbors are 0 and 7. A test records an input and the result you expect. If the actual result differs, find the first comparison that sent execution down the wrong branch.',
      languageNote: choose(
        'A Scanner call to nextInt() expects an integer token. Checking the permitted range happens after reading that token. In a program accepting arbitrary text, hasNextInt() can check the token before conversion.',
        'The expression int(input()) expects integer text. A value such as 0 converts successfully but fails the booking rule. Text such as six causes a ValueError during conversion, before the range check.',
        'int.Parse expects valid integer text. A parsed zero is still an invalid booking. A program accepting arbitrary text can use int.TryParse to check conversion before applying the booking rule.'),
      example: example(number('size', '7') + '\n' + (python
        ? 'if size < 1 or size > 6:\n    print("Review")\nelse:\n    print("Booked")'
        : 'if (size < 1 || size > 6) {\n    ' + print('"Review"') + '\n} else {\n    ' + print('"Booked"') + '\n}'),
        'Review', 'At 7 the first comparison is false. The second is true, so the combined expression sends this booking for review.'),
      correction: { before: 'size < 1 ' + or + ' size >= 6', after: 'size < 1 ' + or + ' size > 6',
        why: 'The first condition rejects a group of exactly six. A single passing test at three would miss this error.' },
      exercise: 'The desk now accepts two through five people. Write the invalid condition and a small set of boundary tests.',
      solution: 'Use size < 2 ' + or + ' size > 5. Check that 1 and 6 produce Review, while 2 and 5 produce Booked. Run all four tests after every edit.',
      takeaway: 'Separate conversion problems from range errors. Keep a test for every bug you fix.',
    },
    {
      heading: 'Separate input, decisions and reporting',
      explanation: 'A report has to describe the entire batch. Read both times first. For each reading, ask whether it is valid before testing for lateness. A counter records how many journeys exceed the deadline. A separate Boolean remembers whether every reading seen so far was acceptable. Only after the final check can you decide which message to print.',
      languageNote: choose(
        'The Java program stores both readings in an int array. The static boolean method isLate tests one reading. The else if prevents an invalid time from being counted. Concatenating the final count with the label produces one output line.',
        'The Python program appends two readings to a list. The is_late function returns a Boolean. The elif branch runs only for valid readings. Convert the count with str before joining it to the report label.',
        'The C# program stores the readings in an int array. The static bool method IsLate tests one reading. The else if separates invalid times from valid late times. String concatenation formats the final count.'),
      example: example((python ? 'times = [42, -1]\nif times[0] < 0 or times[1] < 0:\n    print("Review")\nelse:\n    print("Valid")'
        : 'int[] times = {42, -1};\nif (times[0] < 0 || times[1] < 0) {\n    ' + print('"Review"') + '\n} else {\n    ' + print('"Valid"') + '\n}'),
        'Review', 'This smaller program isolates validation. The first time is valid, but the second invalidates the entire report. You can check that rule before adding the counting logic.'),
      correction: { before: python ? 'valid = minutes >= 0' : 'valid = times[i] >= 0;',
        after: python ? 'if minutes < 0:\n    valid = False' : 'if (times[i] < 0) { valid = false; }',
        why: 'Assigning the latest result to valid can erase an earlier failure. Start with a valid batch and change the flag only when a reading fails.' },
      exercise: 'Test the report with the pairs (30, 30), (31, 44) and (−1, 44). Explain why the last pair needs its own test.',
      solution: 'The outputs are Late: 0, Late: 2 and Review. The last pair catches a program that forgets the invalid first reading when the second one is valid.',
      takeaway: 'Keep the business rule in a helper. Track validity for the entire batch and print one final result.',
    },
  ];
}

const reference = { java: articles('java'), python: articles('python'), csharp: articles('csharp') };

export function documentation(language: Language, sequence: number) {
  return reference[language][sequence - 1];
}
