import { program, type Language } from './fundamentals-v1/challenges';

type Table = { columns: string[]; rows: string[][] };
export type QuestionSupport = {
  context: string;
  hint: string;
  review: string;
  code?: string;
  visual?: Table;
};
type Trio = [QuestionSupport, QuestionSupport, QuestionSupport];

function recap(context: string, hint: string, review: string, example?: string | Table): QuestionSupport {
  return { context, hint, review, ...(typeof example === 'string' ? { code: example } : { visual: example }) };
}
function table(columns: string[], ...rows: string[][]): Table {
  return { columns, rows };
}

// A question can change an input or a statement from Explore. Give it its own
// short example instead of displaying the original program and its output.
function foundations(language: Language): Record<number, Trio> {
  const py = language === 'python';
  const java = language === 'java';
  const say = (value: string) =>
    py ? 'print(' + value + ')' : (java ? 'System.out.println' : 'Console.WriteLine') + '(' + value + ');';
  const number = (name: string, value: string | number) => (py ? '' : 'int ') + name + ' = ' + value + (py ? '' : ';');
  const messages = say('"Catalog"') + '\n' + say('"Ready"');
  const seats = number(py ? 'seats_needed' : 'seatsNeeded', (py ? 'group_size' : 'groupSize') + ' + 1');
  const balance = (n: number) =>
    [number('credit', 500), number('meals', n), number('remaining', 'credit - (meals * 80)')].join('\n');
  const monitor = (n: number) =>
    number('temperature', n) +
    '\n' +
    (py
      ? 'if temperature < 18 or temperature > 30:\n    print("Warning")\nelse:\n    print("Normal")'
      : 'if (temperature < 18 || temperature > 30) {\n    ' +
        say('"Warning"') +
        '\n} else {\n    ' +
        say('"Normal"') +
        '\n}');
  const cycles = (n: number, inside = false) =>
    number('labels', 0) +
    '\n' +
    (py ? 'for i in range(' + n + '):\n    labels += 4' : 'for (int i = 0; i < ' + n + '; i++) {\n    labels += 4;') +
    (inside ? '\n    ' + say('labels') : '') +
    (py ? '' : '\n}') +
    (inside ? '' : '\n' + say('labels'));
  const method = py ? 'minutes_left' : java ? 'minutesLeft' : 'MinutesLeft';
  const helper = py
    ? 'def minutes_left(duration, elapsed):\n    return duration - elapsed'
    : 'static int ' + method + '(int duration, int elapsed) {\n    return duration - elapsed;\n}';
  const label = py ? 'label = "R7K2"' : (java ? 'String' : 'string') + ' label = "R7K2";';
  const delays = py ? 'delays = [2, 8, 3]\ndelays[1] = 4' : 'int[] delays = {2, 8, 3};\ndelays[1] = 4;';
  const late = py
    ? 'def is_late(minutes):\n    return minutes > 30'
    : (java ? 'static boolean isLate' : 'static bool IsLate') + '(int minutes) {\n    return minutes > 30;\n}';
  const report =
    'Count trips over 30 minutes. Print “Late: ” followed by the count. If any time is negative, print only “Review”.';
  return {
    1: [
      recap(
        'The catalog service starts with a comment and two messages.',
        'Find the first action the runtime can perform.',
        py
          ? 'Python reads this script from the top, skipping comments and blank lines.'
          : 'The class contains a designated entry method. The runtime enters it before executing its statements.',
        py
          ? '# Startup\n' + messages
          : (java ? 'public static void main(String[] args)' : 'public static void Main(string[] args)') +
              ' {\n    // Startup\n    ' +
              messages.replace('\n', '\n    ') +
              '\n}',
      ),
      recap(
        'The console receives a text literal. Compare what the developer typed with what the user will see.',
        'Which characters mark the start and end of the text?',
        'Delimiters tell the parser where text begins and ends. To include a quotation mark in the text itself, use an escape sequence.',
        say('"Catalog"'),
      ),
      recap(
        'The operator needs to read the service name and then its current state.',
        'Think about the cursor position when the first call finishes.',
        'Each of these output calls writes a message and then advances the cursor. A second call starts at the new position.',
        messages,
      ),
    ],
    2: [
      recap(
        'A booking adds one place for the guide to a group of six.',
        'Which side names the destination?',
        'A single equals sign connects a destination on the left to an expression on the right. A comparison uses == instead.',
        number(py ? 'group_size' : 'groupSize', 6) + '\n' + seats,
      ),
      recap(
        'One visitor has booked a tour. The guide also needs a seat.',
        'Substitute the group size into the expression before calculating.',
        'Read the value stored in the first line wherever its name occurs in the next line. Count each person once.',
        number(py ? 'group_size' : 'groupSize', 1) + '\n' + seats,
      ),
      recap(
        'The booking form accepts names such as “Ana Cruz” and “Jo Lee”.',
        'Which kind of value can include spaces and letters?',
        'Choose a type according to the operations you need. A person’s name may be displayed or searched without arithmetic.',
      ),
    ],
    3: [
      recap(
        'A meal card starts with 500 credits. Every meal costs 80 credits.',
        'Calculate the cost of the meals before subtracting it.',
        'Multiply the number purchased by the price of one item. Deduct that product from the starting balance.',
        balance(0),
      ),
      recap(
        'A packer has 23 items and can fit five in each full box.',
        'Remove complete groups of five. Focus on what is left.',
        'Integer division counts full groups. The remainder operator measures what cannot fill another group.',
        say('23 % 5'),
      ),
      recap(
        'A teammate is reviewing a meal card calculation for three purchases.',
        'Consider what the next person reading the expression will notice.',
        'Multiplication already takes precedence over subtraction. Parentheses can also identify a meaningful part of a calculation.',
        balance(3),
      ),
    ],
    4: [
      recap(
        'A room monitor chooses a message using two temperature limits. The latest reading is 17.',
        'Compare 17 with the lower limit first. How many comparisons must hold for OR?',
        'OR accepts either condition. Follow the first branch when at least one comparison is true. Otherwise follow the alternate branch.',
        monitor(17),
      ),
      recap(
        'The room has warmed to 18. Use the same monitoring rule with this new reading.',
        'Is a value less than itself? Check the upper limit too.',
        'A strict comparison excludes equality. Test each comparison separately before combining the two results.',
        monitor(18),
      ),
      recap(
        'A sensor is allowed to report any temperature from 18 upward. The test has the form “temperature ? 18”.',
        'Try each candidate with 17, 18 and 19.',
        'An inclusive minimum admits the boundary value and every value above it. Check which symbol expresses both cases.',
      ),
    ],
    5: [
      recap(
        'The printer starts with no labels and adds four each cycle. This run has two cycles.',
        'Write down the total after the first cycle and use it as the starting point for the next.',
        'An accumulator keeps a value between passes. Each += adds to the current value.',
        cycles(2),
      ),
      recap(
        'One printing job spans three cycles. Only the final label count is needed.',
        'Imagine moving the first line inside the loop. What would be lost?',
        'Setup outside a loop runs once. Setup inside a loop runs again on every pass, replacing any earlier value.',
        cycles(3),
      ),
      recap(
        'The print statement now runs inside the loop, immediately after each update.',
        'Trace each addition and write one line whenever execution reaches the print call.',
        'The location of the output call determines how often it runs. A call inside the loop can show intermediate totals.',
        cycles(3, true),
      ),
    ],
    6: [
      recap(
        'An appointment helper receives a duration and elapsed time. Its caller supplies 45 and 12.',
        'Compare the names in the definition with the numbers supplied by the caller.',
        'A definition names the inputs its body can use. A caller supplies actual values, called arguments.',
        helper,
      ),
      recap(
        'A caller asks for the remaining minutes in a 45-minute appointment after 12 minutes.',
        'Which part of the program is waiting for the result?',
        'A return completes the current call and provides a value to the expression that requested it.',
        program(language, say(method + '(45, 12)'), helper),
      ),
      recap(
        'An appointment is ending now, so the remaining time should be zero.',
        'Which pair of inputs produces a difference of zero?',
        'A boundary test checks the transition from time remaining to overtime. Use minutes for both inputs.',
        helper,
      ),
    ],
    7: [
      recap(
        'A routing system receives a delivery label. Character positions start at zero.',
        'Start at R and move one character for every increase in the index.',
        'An index measures the offset from the beginning. Both letters and digits occupy one position in this label.',
        label + '\n' + say(java ? 'label.charAt(2)' : 'label[2]'),
      ),
      recap(
        'The delivery label contains four characters. Number the positions starting at zero.',
        'Write an index under each character. Stop at the final digit.',
        'Length counts the characters. The final index measures how far the last character is from the first.',
        label,
      ),
      recap(
        'A scanner receives “R7K2” and “r7K2” from separate parcels.',
        'What information would disappear if the scanner converted both labels to uppercase?',
        'An identifier can use capitalization as part of its format. Change the original only if the system’s rules allow it.',
      ),
    ],
    8: [
      recap(
        'Three delays were recorded in order. A correction arrives for index 1.',
        'Count the positions starting at zero.',
        'Indexed replacement uses a position to locate an existing entry. The number on the right is the new reading.',
        delays,
      ),
      recap(
        'The readings start as 2, 8 and 3. The assignment updates a position that already exists.',
        'Count the occupied positions before and after the update.',
        'Replacing an element writes into an existing slot. Appending would request another slot.',
        delays,
      ),
      recap(
        'The sensor has sent no readings. This loop normally prints one reading per pass.',
        'Test the first index against the length before entering the body.',
        'The end of a range is exclusive. A loop checks whether a position exists before reading it.',
        py
          ? 'delays = []\nfor i in range(len(delays)):\n    print(delays[i])'
          : 'int[] delays = new int[0];\nfor (int i = 0; i < delays.' +
              (java ? 'length' : 'Length') +
              '; i++) {\n    ' +
              say('delays[i]') +
              '\n}',
      ),
    ],
    9: [
      recap(
        'A tour accepts groups of 1 through 6 people, including both limits.',
        'Focus on the smallest accepted group and its two immediate neighbors.',
        'For a boundary test, choose the limit, a value just outside it and a value just inside it.',
      ),
      recap(
        'A developer changes the booking rules. A previously passing booking test now fails even though its requirement stayed the same.',
        'Compare the program’s old and new behavior.',
        'Keep tests for behavior that must remain stable when adding features. They can flag unintended side effects.',
      ),
      recap(
        'The booking specification defines valid group sizes and when to display “Review”.',
        'What decisions would be ambiguous without that specification?',
        'An input contract states what can arrive, which values are valid and the expected response when a value is outside the supported range.',
      ),
    ],
    10: [
      recap(
        report,
        'Compare each trip independently with the deadline.',
        'Start the count at zero and add one for each valid reading that exceeds the deadline.',
        table(['Trip', 'Minutes'], ['A', '31'], ['B', '35']),
      ),
      recap(
        report,
        'Check whether the whole report is valid before counting late trips.',
        'The report has a batch-wide validation rule. An accepted reading does not cancel an earlier error.',
        table(['Trip', 'Minutes'], ['A', '−1'], ['B', '20']),
      ),
      recap(
        'A trip report and an alert both need to decide when a trip is late.',
        'Suppose the deadline changes next month. How many places would you have to edit?',
        'Shared business rules can be called from several features. A single named helper gives reviewers one place to inspect the policy.',
        late,
      ),
    ],
  };
}

const college: Record<number, Trio> = {
  11: [
    recap(
      'A cinema’s ticket flowchart splits into two paths. One path applies a discount and the other keeps the regular price.',
      'What must be evaluated before the program chooses a path?',
      'Flowcharts distinguish actions from decisions. A decision determines which outgoing path to follow.',
    ),
    recap(
      'Two cinemas disagree about the child discount. One uses age < 12 and the other uses age ≤ 12.',
      'Find the input where the two comparisons have different results.',
      'A strict and an inclusive comparison behave alike on either side of the cutoff. Examine equality separately.',
    ),
    recap(
      'A ticket form receives an age of −3. The child rate applies to valid ages below 12.',
      'Could an impossible age accidentally qualify for a lower price?',
      'Validation establishes which values the pricing policy can meaningfully process. Consider the order of the checks.',
    ),
  ],
  12: [
    recap(
      'A stock import reads a quantity as text, converts it to an integer and then checks the allowed range.',
      'Separate a conversion failure from a number that violates a store rule.',
      'Parsing turns characters into a typed value. Only after conversion can a numeric range check be applied.',
    ),
    recap(
      'A past import accepted a negative quantity between two valid rows. The bug has been fixed.',
      'Which check would catch the same behavior if it came back?',
      'Useful tests preserve both the tricky input and the intended result. Running them after later edits helps protect the fix.',
    ),
    recap(
      'A service reads a file for a form. A missing file could be reported to the user or handled by choosing another file.',
      'Which part of the application knows what to do about the failure?',
      'A handler should have enough context to act safely. Let a failure reach the right caller if the current helper cannot handle it.',
    ),
  ],
  13: [
    recap(
      'A tax calculation is shared by a checkout screen and a background import. Both callers need the amount.',
      'Which action would tie the calculation to a particular way of displaying the result?',
      'Pure calculations use their inputs to produce a return value. Interacting with devices or changing external state introduces side effects.',
    ),
    recap(
      'A teammate extracts a long payroll expression into a helper. The requirements have stayed the same.',
      'Which evidence could show an unintended change in behavior?',
      'Use a handful of representative payroll cases, including a threshold. Structure may change while the agreed behavior stays stable.',
    ),
    recap(
      'An invoice rounds fractional cents down under a client agreement. The arithmetic is already easy to read.',
      'What could a future maintainer learn that the expression alone cannot explain?',
      'Comments are especially useful for decisions that depend on rules outside the program.',
    ),
  ],
  14: [
    recap(
      'An employee directory has a selected row, an in-memory list and a record that was saved to its database. The app closes and reopens.',
      'Which information can be loaded again in a new process?',
      'A screen selection and a running collection belong to the current process unless explicitly stored.',
    ),
    recap(
      'The directory separates the screen, business rules and storage. Its file format is changing from CSV to JSON.',
      'Which part should change if the screen and rules stay the same?',
      'Keep file formats and external connections behind a single interface. Other layers can request records without knowing their format.',
    ),
    recap(
      'Two employees share a name and job title. Either employee may change teams.',
      'Look for a field that stays unique and stable over time.',
      'Reliable record keys distinguish individuals even after ordinary edits.',
      table(['ID', 'Name', 'Role'], ['41', 'Ana Lee', 'Analyst'], ['57', 'Ana Lee', 'Analyst']),
    ),
  ],
  15: [
    recap(
      'Payroll needs the total amount paid and a separate counter for employees earning at least 5,000.',
      'What changes by one each time the condition is true?',
      'Keep each measure separate. A qualifying row contributes differently to a count and to a monetary total.',
      table(['Employee', 'Pay'], ['A', '4,800'], ['B', '5,000']),
    ),
    recap(
      'Finance wants a single summary for the entire batch. The final employee may change the total.',
      'When is every contribution available?',
      'A running value can change after any row. A final report describes the full input, including the last row.',
    ),
    recap(
      'A new payroll batch contains no employees. Yesterday’s total was 12,000.',
      'What value should a new sum start with before any rows contribute?',
      'An accumulator is initialized independently for each batch. Choose the identity value for addition.',
    ),
  ],
  16: [
    recap(
      'Each new product must have a name and a valid starting stock before the first sale.',
      'When is an object first able to receive its required values?',
      'Object creation is an opportunity to establish the rules that every usable object must satisfy.',
    ),
    recap(
      'The Product class describes a name and stock count. A store creates a particular product named Tea with stock 8.',
      'Separate the reusable definition from the item created from it.',
      'A class describes a shape and its operations. Many items can share that definition while holding different values.',
    ),
    recap(
      'Two shoppers each have a basket. Ana adds a book. Lee’s selection must stay unchanged.',
      'Which owner needs a separate copy of the collection?',
      'State shared across the entire class is visible to every object. Per-object state may vary independently.',
      table(['Basket', 'Initial items'], ['Ana', 'None'], ['Lee', 'None']),
    ),
  ],
  17: [
    recap(
      'A handheld scanner uses a battery. The battery can be removed and replaced while the scanner keeps its identity.',
      'Is the scanner itself a battery, or does it use one as a part?',
      'A subtype can stand in for its parent. A component can instead be attached to another object and do one part of its work.',
    ),
    recap(
      'A fleet report calls wheels() on every vehicle without branching on vehicle type.',
      'The call stays the same. Which object determines the result?',
      'A common interface allows a caller to request an operation while the receiving object supplies its own implementation.',
      table(['Vehicle', 'wheels()'], ['Bike', '2'], ['Car', '4']),
    ),
    recap(
      'Account balances may change only when withdrawal and deposit rules are satisfied. Several screens can request an update.',
      'Where can one check protect every caller?',
      'Encapsulation keeps data and the rules for changing it together. Exposing unrestricted writes makes those rules easy to bypass.',
    ),
  ],
  18: [
    recap(
      'A library form has a Borrow button with a registered handler. The form is idle until the member activates a control.',
      'What signal tells the program that the user activated this button?',
      'A handler waits for a matching event. Registering it connects the control to the code that should run later.',
    ),
    recap(
      'A mobile app and a desktop form can both lend the last available copy. They share a borrowing service.',
      'Which check would both callers have to pass?',
      'A visual control can guide one user. A shared operation can enforce the same lending policy for every request.',
    ),
    recap(
      'A user has completed a form, but the database could not save the loan. The entered details are still available.',
      'What would help the user recover without entering everything again?',
      'The message should describe what actually happened and make a safe next step possible.',
    ),
  ],
  19: [
    recap(
      'A program already knows the position of a record in an array. It needs the value at that position without searching.',
      'Would doubling the array length require more steps for this lookup?',
      'Big O describes how the work scales. Array positions are computed from a starting address and an offset.',
    ),
    recap(
      'A comparison routine performs about n × n checks on n records. The next batch has twice as many records.',
      'Replace both occurrences of n with 2n.',
      'A quadratic estimate has two factors that grow with the input. Compare the new product to the original product.',
    ),
    recap(
      'A scanner can look through earlier rows on each visit or maintain a separate table of codes already seen.',
      'What resource does the extra table occupy while the program runs?',
      'Time and space can trade off. Storing an index can avoid repeating a scan.',
    ),
  ],
  20: [
    recap(
      'A drawing app must reverse the most recent edit first. The history shows the oldest action first.',
      'Which end of the history should supply the next undo?',
      'Compare last-in, first-out behavior with first-in, first-out behavior. Match the order to the user’s expectation.',
      table(['First', 'Second', 'Third'], ['Draw', 'Move', 'Color']),
    ),
    recap(
      'The current linked-list node holds a customer name and a link to another node. The nodes may be far apart in memory.',
      'Which part identifies a destination rather than describing the current customer?',
      'Traversal follows stored connections. A missing connection marks the end of a simple list.',
      table(['Node', 'Customer', 'Link'], ['A', 'Bella', 'C'], ['C', 'Dana', 'End']),
    ),
    recap(
      'New support requests join at the rear. A linked queue already tracks the customer at the front.',
      'How much work does it take to locate the last node from the front?',
      'A pointer can provide direct access to one end of a chain. Consider which operation uses the rear most often.',
    ),
  ],
  21: [
    recap(
      'A recursive sum calls itself with a smaller number. At zero it can give a result immediately.',
      'Which part of the definition needs no further call?',
      'A recursive solution needs both progress toward a smaller problem and a condition that produces an answer directly.',
    ),
    recap(
      'Starting at A, a search should visit both immediate neighbors before moving on to a more distant stop.',
      'Should a newly discovered stop jump ahead of earlier discoveries?',
      'Breadth-first search visits nodes by distance in edges. The order of pending nodes determines which layer is explored next.',
      table(['From', 'To'], ['A', 'B and C'], ['B', 'D']),
    ),
    recap(
      'A route contains a cycle, A → B → C → A. A traversal should process each stop at most once.',
      'What information must survive from earlier visits?',
      'Before scheduling a neighbor, check whether it has already been discovered. This works even when several paths reach one node.',
    ),
  ],
  22: [
    recap(
      'A search compares a target with the middle key and discards half the remaining range.',
      'When can the middle key tell you which side cannot contain the target?',
      'Eliminating a range is safe only when every key in it is known to fall on the wrong side of the comparison.',
    ),
    recap(
      'A hash table maps product codes to numbered buckets. Two different codes produce the same bucket index.',
      'Distinguish a repeated key from two distinct keys sharing a destination.',
      'A hash selects a storage location. Comparing the original keys is still necessary when more than one entry can be stored there.',
      table(['Code', 'Bucket'], ['P7', '3'], ['M2', '3']),
    ),
    recap(
      'An agent enters a ticket ID and needs the associated support record, including its status.',
      'Is knowing whether the ID exists enough?',
      'Membership answers a yes-or-no question. A key paired with a value can also retrieve details about a record.',
    ),
  ],
  23: [
    recap(
      'A student table allows people to have the same name. Each row needs one official identifier.',
      'Which constraint requires a unique, nonempty identity?',
      'A table design should distinguish rows even when display fields match or change.',
      table(['ID', 'Name'], ['7', 'Ana'], ['9', 'Ana']),
    ),
    recap(
      'An enrollment contains a student ID. The database must reject a link to a student who does not exist.',
      'Which rule checks a value against a key in a different table?',
      'Referential integrity ensures that a relationship points to an existing parent record.',
      table(['Table', 'Example IDs'], ['Student', '7, 9'], ['Enrollment', '7, 12']),
    ),
    recap(
      'Each student may take several courses and each course may have many students.',
      'Where could you store one pair of IDs per enrollment?',
      'Associations can have properties of their own, such as an enrollment date. The design needs room for any number of pairs.',
    ),
  ],
  24: [
    recap(
      'A student row currently has several course codes in one field. The team wants one value per field.',
      'Start with the earliest rule in normalization.',
      'The normal forms build on one another. Consider whether the problem concerns repeated values, part of a key or a dependency between non-key attributes.',
      table(['Student', 'Courses'], ['7', 'CS1, CS2']),
    ),
    recap(
      'Enrollment is identified by the pair (student ID, course ID). A course title is determined by the course ID alone.',
      'Would the title change if only the student changed?',
      'For a composite key, test whether each non-key field needs every part of the key to determine its value.',
    ),
    recap(
      'A transfer is still in progress. The debit succeeded but the matching credit failed. No change has been committed.',
      'Which operation would restore the starting balances?',
      'A transaction groups changes into one unit. Decide whether the pending changes should become permanent or be discarded.',
    ),
  ],
  25: [
    recap(
      'A report groups sales by customer. Only paid rows should enter each group.',
      'At what stage do individual rows still exist before totals are calculated?',
      'A row predicate acts on individual orders. A group predicate acts on an aggregate such as a customer total.',
      table(['Customer', 'Status', 'Amount'], ['A', 'Paid', '50'], ['A', 'Pending', '20']),
    ),
    recap(
      'Finance wants the combined value of all paid orders, including two equal purchases.',
      'Will counting the rows tell you the amount spent?',
      'An aggregate reduces many rows to one result. Decide whether each row contributes one unit or its monetary value.',
      table(['Order', 'Amount'], ['A', '5'], ['B', '5'], ['C', '9']),
    ),
    recap(
      'A report uses an inner join on customer ID. Some records have no partner in the other table.',
      'Try forming one pair for each equal ID. Which records are left over?',
      'A join builds pairs according to its ON condition. Different join types handle records without a partner differently.',
      table(['Source', 'Customer IDs'], ['Customers', '1, 2'], ['Orders', '2, 3']),
    ),
  ],
  26: [
    recap(
      'A client sends the customer code 007. The receiver must display exactly three characters.',
      'Should 007 and 7 be interchangeable in this contract?',
      'Arithmetic values and formatted identifiers have different requirements. Consider what a number conversion does to formatting.',
    ),
    recap(
      'An application has an in-memory product record. It needs to send that record as JSON to another service.',
      'Which direction is the data moving, from object to message or back again?',
      'At the sending boundary, data is converted to a transport representation. The receiver reconstructs usable values from that representation.',
    ),
    recap(
      'A new app wants to include a currency code. Older readers expect id and cents, and ignore extra fields.',
      'Can the original required fields keep their names, units and types?',
      'Backward compatibility means old clients can continue to interpret the existing contract when newer clients receive additional information.',
    ),
  ],
  27: [
    recap(
      'A catalog client wants the current details of item 7 without creating, editing or removing anything.',
      'Which HTTP method describes retrieval?',
      'The path identifies the resource. The method communicates what the client wants to do with it.',
      table(['Resource', 'Response format'], ['/items/7', 'application/json']),
    ),
    recap(
      'A product lookup receives an HTTP response with status 503. The client needs to decide what the response means.',
      'Compare the 5xx family with the 4xx family.',
      'A server-side failure is different from a request for an unknown resource. Consider whether a later request might succeed.',
      table(['Request', 'Status'], ['GET /items/7', '503']),
    ),
    recap(
      'A service sends a SOAP operation with a header and a body. Its receiver expects both parts inside one structured message.',
      'Which format uses nested tags to contain the parts?',
      'A SOAP message has an outer container around its optional header and required body. This structure is separate from the transport protocol.',
    ),
  ],
  28: [
    recap(
      'A checkout sends a request again after losing the first response. The retry must refer to the same purchase.',
      'What must stay the same across attempts while being unique to this order?',
      'A service can remember an outcome under a stable operation identifier. A timestamp or product name alone cannot reliably tie retries to one purchase.',
    ),
    recap(
      'Inventory has reserved a book for checkout. The payment provider explicitly declines the charge.',
      'Which earlier action needs to be undone so another customer can buy the book?',
      'A compensating action reverses a completed step when a later step cannot succeed.',
      table(['Step', 'Result'], ['Inventory', 'Reserved'], ['Payment', 'Declined']),
    ),
    recap(
      'A customer database has been copied into a new system. The original is still available.',
      'What evidence could show both missing rows and incorrectly converted fields?',
      'Reconciliation checks completeness and accuracy. A successful import message alone cannot show whether every field arrived intact.',
    ),
  ],
};

const support: Record<Language, Record<number, Trio>> = {
  java: { ...foundations('java'), ...college },
  python: { ...foundations('python'), ...college },
  csharp: { ...foundations('csharp'), ...college },
};

export function questionSupport(language: Language, sequence: number, index: number): QuestionSupport {
  const item = support[language][sequence]?.[index];
  if (!item)
    throw Error('Missing knowledge check context for ' + language + ' lesson ' + sequence + ' question ' + (index + 1));
  return item;
}
