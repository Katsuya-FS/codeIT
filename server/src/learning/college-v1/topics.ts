import { contentId, languages, names } from '../fundamentals-v1/challenges';

export const modules = [
  ['CC2', 'Problem Solving and Reliability', 11, 12],
  ['CC3', 'Intermediate Programming', 13, 15],
  ['PF101', 'Object-Oriented Programming', 16, 18],
  ['CC4', 'Data Structures and Algorithms', 19, 22],
  ['IM101', 'Database Systems', 23, 25],
  ['IPT101', 'Application Integration', 26, 28],
] as const;
export const chapters = languages.flatMap((language) =>
  modules.map(([subject, label, start, end], index) => ({
    id: contentId(language, 4, index + 2),
    language,
    subject,
    label,
    start,
    end,
    title: names[language] + ' · ' + subject + ' · ' + label,
  })),
);

type Quiz = [string, string, string, string, string];
type Topic = {
  title: string;
  skills: string;
  goal: string;
  scene: string;
  concept: string;
  depth: string;
  practice: string;
  before: string;
  after: string;
  why: string;
  exercise: string;
  solution: string;
  takeaway: string;
  quiz: [Quiz, Quiz, Quiz];
};
export const topics: Record<number, Topic> = {
  11: {
    title: 'Planning Before Coding',
    skills: 'Pseudocode, flowcharts, boundary testing',
    goal: 'Turn a pricing brief into an ordered set of decisions.',
    scene: 'A cinema admits children under 12 at half price. Two cashiers disagree about a customer aged exactly 12.',
    concept:
      'Start with a contract. List the inputs, units, allowed range and exact output. Then write pseudocode in everyday language. Each decision should have a yes path and a no path.',
    depth:
      'In a flowchart, a diamond asks a question and a rectangle performs an action. Trace a negative age first, then an eligible age and finally an adult. Nest a question only if its answer depends on the previous one. For a checkout, test eligibility before applying a member rate.',
    practice: 'Write a decision table before opening the editor. Test just below, at and just above each cutoff.',
    before: 'age <= 12 → half price',
    after: 'age < 12 → half price',
    why: 'Under excludes the cutoff. A single equality sign changes who receives the discount.',
    exercise: 'Free parking applies for up to two hours. Identify the first paid hour and three tests.',
    solution: 'Check 1, 2 and 3 hours. Only 3 should trigger payment.',
    takeaway: 'A small set of boundary examples turns vague language into a testable contract.',
    quiz: [
      [
        'What belongs inside a decision diamond in a flowchart?',
        'A yes/no condition',
        'An assignment',
        'A receipt',
        'A condition selects one of two outgoing paths.',
      ],
      ['Which age distinguishes < 12 from ≤ 12?', '12', '11', '13', 'Both comparisons agree everywhere except 12.'],
      [
        'Where should the ticket program send an invalid age?',
        'To a rejection branch first',
        'To child pricing',
        'To adult pricing',
        'Reject impossible input before it can qualify for a benefit.',
      ],
    ],
  },
  12: {
    title: 'Writing Reliable Programs',
    skills: 'Validation, exceptions, regression tests',
    goal: 'Prevent a bad value from producing a plausible but incorrect result.',
    scene: 'A stock import has a negative quantity between two valid rows. A partial report would mislead the warehouse.',
    concept:
      'Distinguish a parsing error, such as text where a number belongs, from a business error such as a negative quantity. Validate before changing state. Decide whether to reject a single row or the whole batch.',
    depth:
      'An exception interrupts normal execution. Catch the specific error at the boundary that can explain it. Use finally or managed resources for cleanup. Reproduce a defect with a small failing case, fix the cause, then keep the case as a regression test.',
    practice: 'Test empty, valid and mixed batches. Never silently substitute zero for a failed conversion.',
    before: 'read → update totals → validate',
    after: 'read → validate → update totals',
    why: 'A rejected value must never contaminate totals. Only print after the batch is accepted.',
    exercise: 'An import accepts nonnegative counts. Explain how to test [4, −1, 5].',
    solution: 'Expect one rejection and no report. The last valid entry must not clear the earlier error.',
    takeaway: 'Make failure states explicit and repeatable.',
    quiz: [
      [
        'Which situation is a parsing problem during a stock import?',
        'Reading “two” as an integer',
        'A stock level of −2',
        'A count of zero',
        'A valid integer can still violate a business rule.',
      ],
      [
        'What makes a regression test useful?',
        'It reproduces an old bug',
        'It runs only once',
        'It ignores errors',
        'Replaying the failing input protects the fix.',
      ],
      [
        'When should you catch an exception?',
        'Where recovery or reporting is possible',
        'After printing success',
        'Only during testing',
        'Handle specific failures where a useful response can be chosen.',
      ],
    ],
  },
  13: {
    title: 'Organizing Maintainable Programs',
    skills: 'Refactoring, documentation, helper methods',
    goal: 'Extract one named calculation and verify unchanged behavior.',
    scene: 'A rate change reached the web checkout but missed the printed invoice. Both copied the same formula.',
    concept:
      'A helper has a contract. Its parameters tell callers what to supply and its return value tells them what they receive. Separate reading input, calculating a value and presenting a result.',
    depth:
      'Refactoring changes structure while keeping observable behavior. Capture representative outputs before moving code. Extract a pure calculation, replace one call site at a time, then change the policy in a separate step.',
    practice: 'Document units, rounding and exceptions to the rule. A comment that repeats the assignment adds little.',
    before: 'invoice = hours × rate\npreview = hours × rate',
    after: 'invoice = pay(hours, rate)\npreview = pay(hours, rate)',
    why: 'A single policy is easier to review, name and change.',
    exercise: 'Which inputs should a reusable tax helper accept?',
    solution: 'Supply the taxable amount and rate. Return the tax. Keep the receipt printer outside.',
    takeaway: 'One source of business logic limits accidental differences.',
    quiz: [
      [
        'What should a pure helper avoid?',
        'Printing a receipt',
        'Returning a number',
        'Accepting parameters',
        'Printing couples the rule to a particular interface.',
      ],
      [
        'How do you check a refactor?',
        'Compare outputs for the same inputs',
        'Count comments',
        'Rename all variables',
        'Behavior should stay stable across the change.',
      ],
      [
        'Which comment would help a developer maintain the invoice calculation?',
        'Why cents are rounded down',
        'Increment i by one',
        'Create an integer',
        'State the policy a reviewer cannot infer from a line of code.',
      ],
    ],
  },
  14: {
    title: 'Managing Application Data',
    skills: 'Records, files, persistence, repositories',
    goal: 'Trace a change from a form through validation to persistent storage.',
    scene: 'After restarting an employee directory, all new hires disappear. The application only changed a list in memory.',
    concept:
      'A record groups related fields under a stable identity. A collection holds many records. A file or database retains them between runs. Separate the display, the rules and the storage adapter.',
    depth:
      'A file reader opens a resource, decodes each record and closes the handle even on failure. An indexed array offers quick lookup by position. A linked list follows references, allowing local insertion when you already hold the node. Neither replaces persistent storage.',
    practice: 'Validate unique identifiers before writing. Confirm persistence by reloading through the same adapter.',
    before: 'save by employee name',
    after: 'save by immutable employee ID',
    why: 'Two people can share a name and names can change.',
    exercise: 'A save fails halfway through. What should the screen show?',
    solution: 'Keep unsaved edits, explain the failure and offer retry. Confirm success only after storage acknowledges it.',
    takeaway: 'Keep durable state distinct from what the screen currently displays.',
    quiz: [
      [
        'Which part of an employee directory survives an application restart?',
        'A committed record',
        'A temporary list',
        'A selected row',
        'Durable storage outlives the process.',
      ],
      [
        'Which layer reads a file?',
        'Storage adapter',
        'View label',
        'Pricing rule',
        'Separate storage details so they can change independently.',
      ],
      [
        'Which field best identifies an employee?',
        'Permanent employee ID',
        'First name',
        'Job title',
        'A stable unique key distinguishes people with similar information.',
      ],
    ],
  },
  15: {
    title: 'Building Business Reports',
    skills: 'Aggregation, report formatting, reconciliation',
    goal: 'Build a summary whose totals can be reconciled with individual records.',
    scene: 'Finance needs both a total payroll figure and a count of employees meeting a reporting threshold.',
    concept:
      'Decide what one input row represents before adding values. Compute the amount for a single row, then update independent totals and counts. Format only after processing the complete batch.',
    depth:
      'A report can count qualifying people while adding pay for everyone. The condition belongs around the count only. State how to handle an empty collection and whether the cutoff is inclusive.',
    practice: 'Reconcile a small hand-calculated example against the report. Keep monetary values in whole minor units.',
    before: 'if eligible → add pay and count',
    after: 'add pay for everyone\nif eligible → increment count',
    why: 'A conditional total excludes records that still contribute to payroll.',
    exercise: 'Two workers earn 40 and 60. The reporting cutoff is 60 inclusive. Predict the totals.',
    solution: 'Total pay is 100. Exactly one worker qualifies.',
    takeaway: 'Every reported number needs a precise definition of its population.',
    quiz: [
      [
        'What should the payroll report’s eligibility counter store?',
        'How many rows qualify',
        'The largest amount',
        'The last row',
        'Counting and summing answer different questions.',
      ],
      [
        'When do you print a batch summary?',
        'After processing the rows',
        'Before reading each row',
        'Only on a qualifying row',
        'A complete total includes the final record.',
      ],
      ['What is the sum of an empty payroll?', '0', 'The previous total', '1', 'Initialize totals for each new batch.'],
    ],
  },
  16: {
    title: 'From Functions to Objects',
    skills: 'Classes, constructors, state, object identity',
    goal: 'Identify which state and behavior belong together in a class.',
    scene: 'A shop has two identical products at different branches. Selling one must leave the other branch unchanged.',
    concept:
      'A class describes a type. An instance holds the values for one particular object. A constructor establishes a valid starting state. Methods receive arguments and can consult or change that state.',
    depth:
      'Procedural code passes data into a function. An instance method can use fields on its receiver. Keep per-product stock on each instance. A static field belongs to the type and may unintentionally share a value across instances. Validate conversions and watch for overflow when multiplying prices.',
    practice: 'Give each constructor a clear invariant, such as a nonnegative initial stock.',
    before: 'Product.sharedStock = 5',
    after: 'branchProduct.stock = 5',
    why: 'A class-wide field would make two branches overwrite the same quantity.',
    exercise: 'Two baskets start empty. Add one item to the first. What must remain true?',
    solution: 'The second remains empty because each basket owns its collection.',
    takeaway: 'Identify the owner of each piece of mutable state.',
    quiz: [
      [
        'What creates a valid initial state?',
        'Constructor',
        'Report footer',
        'Loop condition',
        'Construction is the first opportunity to enforce invariants.',
      ],
      [
        'What is an instance?',
        'One concrete object',
        'A type definition',
        'A source file',
        'Each instance has its own identity.',
      ],
      [
        'Where should one basket’s items live?',
        'On that basket',
        'In one shared static list',
        'In a screen label',
        'Independent state prevents changes leaking between baskets.',
      ],
    ],
  },
  17: {
    title: 'Designing Reusable Objects',
    skills: 'Encapsulation, abstraction, inheritance, polymorphism, composition',
    goal: 'Choose between an is-a relationship and a has-a relationship.',
    scene: 'A fleet includes buses and bikes. Both can move, but only one has an engine.',
    concept:
      'Encapsulation protects state through controlled operations. Abstraction exposes only what a caller needs. Inheritance specializes a more general type. Polymorphism lets different objects respond to the same operation in their own way.',
    depth:
      'A bus is a vehicle and has an engine. Composition delegates a job to another object. A subtype must honor the promised behavior of its parent. Access modifiers constrain which callers can modify implementation details.',
    practice: 'Prefer a small interface with a well-defined responsibility. Use composition for replaceable parts.',
    before: 'Engine is a Vehicle',
    after: 'Car has an Engine',
    why: 'A part cannot stand in for the whole vehicle.',
    exercise: 'A receipt can be emailed or printed. How can checkout support both?',
    solution: 'Depend on one delivery operation. Supply an email or printer implementation to handle the details.',
    takeaway: 'Design around behavior callers can rely on.',
    quiz: [
      [
        'Which relationship best models a device with a replaceable battery?',
        'Composition',
        'Inheritance from Battery',
        'A global variable',
        'A battery is a component of the device.',
      ],
      [
        'Which principle lets different vehicle types implement the same operation in different ways?',
        'Polymorphism',
        'Parsing',
        'Sorting',
        'The object supplies the behavior at runtime.',
      ],
      [
        'How should callers adjust a balance?',
        'Through a validated operation',
        'By writing a private field',
        'By editing a label',
        'Encapsulation keeps the rules close to the state.',
      ],
    ],
  },
  18: {
    title: 'Event-Driven Applications',
    skills: 'Events, controls, validation, UI state',
    goal: 'Trace an event from user input through the business rule to a visible update.',
    scene: 'Two rapid clicks on Borrow should never issue the same book twice.',
    concept:
      'A control emits an event. A registered handler reads the current input, asks the application to perform an action and refreshes the display. Unlike sequential console input, events may arrive in different orders.',
    depth:
      'Text boxes supply strings, menus choose commands and buttons trigger handlers. Convert and validate values before calling the service. A disabled button is useful feedback, but the service must still check availability. Keep slow operations off the interface thread.',
    practice: 'Test repeated clicks, missing selections and failed saves. Make feedback available to keyboard users.',
    before: 'click → show success → save',
    after: 'click → validate → save → show result',
    why: 'Success before a confirmed write tells the user something that may be false.',
    exercise: 'A member tries to borrow an unavailable book. Which values change?',
    solution: 'Show a helpful message. Keep the stock and loan records unchanged.',
    takeaway: 'A handler coordinates a request. Domain rules decide whether it is valid.',
    quiz: [
      [
        'What starts a button handler?',
        'A click event',
        'A class declaration',
        'A database column',
        'Events signal an interaction.',
      ],
      [
        'Which protects stock on every interface?',
        'A service rule',
        'A button color',
        'A tooltip',
        'A shared service checks requests from every caller.',
      ],
      [
        'What follows a failed save?',
        'Show recovery guidance',
        'Show success',
        'Discard all input',
        'Preserve enough context to retry safely.',
      ],
    ],
  },
  19: {
    title: 'Data Structures and Efficiency',
    skills: 'Big O, arrays, records, references',
    goal: 'Compare the work and storage required by two lookup strategies.',
    scene: 'An import grows from 100 to 10,000 records. Checking every earlier row for duplicates becomes noticeably slow.',
    concept:
      'Big O describes how work grows as input size n increases. Direct array access is O(1). A full scan is O(n). Comparing every pair takes O(n²). These describe growth, not elapsed seconds.',
    depth:
      'Arrays store indexed slots. A reference identifies an object rather than copying its fields. Two references can point to the same record. Dynamic collections can grow by allocating extra capacity. A lookup table trades additional memory for fewer comparisons.',
    practice:
      'Estimate the maximum input size. Measure comparisons on both typical and worst-case inputs before optimizing.',
    before: 'copy = original reference',
    after: 'copy = independent snapshot',
    why: 'Editing a shared record also changes what the original reference observes.',
    exercise: 'How many comparisons does a full scan of 80 records make for a missing key?',
    solution: '80. Doubling the records doubles the work for that scan.',
    takeaway: 'Choose a structure based on the operations used most often.',
    quiz: [
      ['What is the time complexity of reading an array element by its index?', 'O(1)', 'O(n)', 'O(n²)', 'The address follows directly from the index.'],
      ['By what factor does quadratic work grow when the input size doubles?', '4', '2', '1', 'The square of twice n is four times n squared.'],
      [
        'What does a lookup table usually spend to save time?',
        'Memory',
        'Accuracy',
        'Input records',
        'Extra storage avoids repeated scanning.',
      ],
    ],
  },
  20: {
    title: 'Stacks, Queues and Linked Lists',
    skills: 'FIFO, LIFO, nodes, insertion and removal',
    goal: 'Identify which item leaves a collection next and implement removal safely.',
    scene: 'A support team must serve customers fairly. A browser must return to the page visited most recently.',
    concept:
      'A queue adds at the rear and removes from the front, first in, first out (FIFO). A stack pushes and pops at the same end, last in, first out (LIFO). Choose the removal rule before writing code.',
    depth:
      'A linked node contains a value and a reference to the next node. Removing the head advances that reference. Keep a tail for efficient appends. Traversal follows links one at a time. A priority queue instead serves the highest-priority request.',
    practice: 'Guard against removal from an empty structure and test the transition from one item to zero.',
    before: 'read top → check size',
    after: 'check size → read top',
    why: 'Reading first may address an invalid position.',
    exercise: 'Bella, Carlos and Dana arrive. Bella leaves and Francis arrives. Who is next in a queue?',
    solution: 'Carlos has waited longest. A stack would remove Francis first.',
    takeaway: 'The removal rule determines what a collection means to the user.',
    quiz: [
      ['Which structure supports undo?', 'Stack', 'FIFO queue', 'Unordered set', 'Undo reverses the latest change first.'],
      [
        'What tells a traversal where to go from the current linked-list node?',
        'Its next reference',
        'Its price',
        'Its type name',
        'The link identifies the next node or the end.',
      ],
      [
        'Why keep a queue tail?',
        'Append without traversal',
        'Sort all entries',
        'Prevent all duplicates',
        'The rear is immediately available.',
      ],
    ],
  },
  21: {
    title: 'Recursion, Trees and Graphs',
    skills: 'Base cases, depth-first and breadth-first traversal',
    goal: 'Trace a traversal and prevent a cycle from repeating forever.',
    scene: 'A delivery map contains round trips. A route finder must not revisit the same stop indefinitely.',
    concept:
      'A recursive call solves a smaller instance. A base case returns directly. A tree has a hierarchy. A general graph connects vertices through edges and can contain cycles.',
    depth:
      'Depth-first search follows a branch using a call stack or explicit stack. Breadth-first search uses a queue and explores by distance in edges. Mark a node when enqueuing it. In an unweighted graph this gives the fewest edges to each reachable vertex.',
    practice: 'Test disconnected vertices and cycles. Prefer iteration when recursion depth may be large.',
    before: 'visit every neighbor again',
    after: 'schedule each unseen neighbor once',
    why: 'A route back to the starting point would otherwise keep generating work.',
    exercise: 'A connects to B and C. B connects to D. In alphabetical breadth-first order, which comes first, C or D?',
    solution: 'C is one edge away. D belongs to the next layer.',
    takeaway: 'Traversal order and stopping conditions are part of correctness.',
    quiz: [
      [
        'What ends recursion?',
        'Base case',
        'Another identical call',
        'A longer input',
        'A direct answer stops further calls.',
      ],
      ['Which structure keeps the next nodes in order for breadth-first search (BFS)?', 'Queue', 'Stack', 'Single counter', 'Earlier discoveries are processed first.'],
      [
        'What prevents cycles from repeating?',
        'A visited set',
        'A larger display',
        'Sorting labels',
        'Remembering discovered nodes avoids repeated work.',
      ],
    ],
  },
  22: {
    title: 'Searching, Sorting and Hashing',
    skills: 'Binary search, sorting, hashing, maps and sets',
    goal: 'Choose an algorithm without losing arrival order.',
    scene: 'Support agents need both a fair line and a quick way to check if an ID is waiting.',
    concept:
      'Linear search works on any order. Binary search discards half a sorted range after comparing its middle value, requiring O(log n) comparisons. Sorting can pay off for repeated searches but changes the original order.',
    depth:
      'Insertion sort shifts larger entries to insert one value into a sorted prefix. A hash function maps a key to a bucket. Collisions require checking keys. A set records membership, a map associates keys with values. Hash lookups average O(1) with good distribution.',
    practice: 'Preserve the original queue. Use a separate index for lookup and document what happens on equal priority.',
    before: 'sort waiting customers by ID',
    after: 'preserve arrivals and index IDs separately',
    why: 'Sorting the service line changes who is served first.',
    exercise: 'Would you sort 20 unsorted entries for a single membership check?',
    solution: 'A linear scan needs at most 20 checks. Sorting first adds work and can change ordering.',
    takeaway: 'Fast lookup and fair processing are separate requirements.',
    quiz: [
      [
        'What does binary search require?',
        'Sorted keys',
        'Random order',
        'Unique prices',
        'Ordering lets a comparison eliminate half the range.',
      ],
      [
        'What is a hash collision?',
        'Two keys use one bucket',
        'One item is removed',
        'A list is sorted',
        'Compare keys within the bucket to distinguish entries.',
      ],
      ['What stores an ID and its record?', 'Map', 'Boolean', 'Counter', 'A map associates a key with a value.'],
    ],
  },
  23: {
    title: 'Designing a Database',
    skills: 'ER diagrams, cardinality, primary and foreign keys',
    goal: 'Translate a real relationship into tables with reliable keys.',
    scene:
      'Students take several courses. Each course has many students. A spreadsheet cell containing several IDs makes changes difficult.',
    concept:
      'An entity is something you track. An attribute describes it. A schema defines its table and constraints. The primary key uniquely identifies a row. A foreign key refers to a key in another table.',
    depth:
      'Draw an entity relationship diagram with a box for each entity and cardinality at each end. Resolve many-to-many relationships through a linking table. A database management system enforces constraints across many writes, unlike independent files.',
    practice: 'Choose keys that stay stable when names or contact details change. Reject orphan references.',
    before: 'Student(id, course1, course2)',
    after: 'Student(id) · Enrollment(student_id, course_id) · Course(id)',
    why: 'A row per enrollment can represent any number of courses.',
    exercise: 'Two authors can write several books together. What table connects them?',
    solution: 'Authorship holds a book ID and an author ID. Make the pair unique.',
    takeaway: 'Relationships are data and deserve explicit constraints.',
    quiz: [
      [
        'What uniquely identifies a row?',
        'Primary key',
        'Display name',
        'Sort order',
        'Keys stay distinct even when names match.',
      ],
      [
        'What protects a link to another table?',
        'Foreign key',
        'Column color',
        'A comment',
        'A reference must match an existing key.',
      ],
      [
        'How should many-to-many links be stored?',
        'Junction table',
        'Comma-separated list',
        'Duplicate columns',
        'One row per association scales with the relationship.',
      ],
    ],
  },
  24: {
    title: 'Organizing and Protecting Data',
    skills: '1NF, 2NF, 3NF, constraints and transactions',
    goal: 'Remove update anomalies and preserve consistency across a multi-step write.',
    scene: 'A department phone number appears in 400 employee rows. One edit leaves several contradictory versions.',
    concept:
      'First normal form stores one value per field. Second normal form requires non-key attributes to depend on the whole candidate key. Third normal form removes dependencies through other non-key attributes.',
    depth:
      'Store each fact with the key that determines it. Reconnect tables through foreign keys. Group dependent writes in a transaction. COMMIT accepts all the changes and ROLLBACK cancels pending changes after a failure.',
    practice:
      'Test insertion, update and deletion separately. Keep unique constraints even when the interface checks for duplicates.',
    before: 'Employee(id, department_id, department_phone)',
    after: 'Employee(id, department_id) · Department(id, phone)',
    why: 'The phone belongs to a department. Changing it once prevents inconsistent copies.',
    exercise: 'A transfer debits one account but fails to credit the second. What should happen?',
    solution: 'Roll back both steps so the initial balances remain intact.',
    takeaway: 'Normalization reduces contradictory copies. Transactions protect related writes.',
    quiz: [
      [
        'Which normal form first rules out repeating groups?',
        '1NF',
        'An index',
        'A view',
        'One value per attribute makes filtering predictable.',
      ],
      [
        'What violates 2NF?',
        'Depending on part of a composite key',
        'A foreign key',
        'A single ID',
        'A partial dependency belongs in a separate relation.',
      ],
      ['What cancels an unfinished transaction?', 'ROLLBACK', 'COMMIT', 'SELECT', 'Rollback discards pending changes.'],
    ],
  },
  25: {
    title: 'Retrieving Business Information',
    skills: 'SQL, joins, WHERE, GROUP BY, aggregates and set operations',
    goal: 'Produce one sales total per customer from related records.',
    scene: 'An online store needs a report of paid orders. Customers can share names and an order may still be pending.',
    concept:
      'FROM selects a source. JOIN pairs related rows through an ON condition. WHERE keeps rows that meet a predicate. GROUP BY collects related rows so SUM or COUNT can compute one result per group.',
    depth:
      'Group by stable keys. HAVING filters groups after aggregation. ORDER BY sorts the result. UNION combines distinct compatible rows and INTERSECT keeps shared ones. A join that matches too many rows can multiply totals.',
    practice: 'Verify the row count before and after a join. Test duplicate names, missing matches and empty inputs.',
    before: 'GROUP BY customer_name',
    after: 'GROUP BY customer_id',
    why: 'A display name is not guaranteed to be unique.',
    exercise: 'Three matching amounts are 5 paid, 7 pending and 5 paid. What is the paid total?',
    solution: 'Filter first. Both paid rows count, even though they have equal amounts. Total 10.',
    takeaway: 'Check the meaning of one row before aggregating it.',
    quiz: [
      ['What filters rows before grouping?', 'WHERE', 'ORDER BY', 'HAVING', 'WHERE controls which rows enter each group.'],
      ['Which returns a total amount?', 'SUM', 'COUNT', 'MIN', 'SUM adds all eligible amounts.'],
      [
        'What does an inner join exclude?',
        'Unmatched rows',
        'All repeated amounts',
        'Every key',
        'Only matching pairs survive the join.',
      ],
    ],
  },
  26: {
    title: 'Exchanging Data Between Systems',
    skills: 'Interoperability, JSON, serialization and contracts',
    goal: 'Convert a validated record into a predictable message.',
    scene: 'A payment service reads dollars while a store sends cents. The same integer can describe two different amounts.',
    concept:
      'A contract names fields, their types, units and which are required. Serialization converts data to a message. Deserialization reconstructs values. JSON distinguishes numeric values from quoted text.',
    depth:
      'Compiled and interpreted languages can exchange messages without sharing internal memory. Validate incoming types and ranges before conversion. Use a serializer for general text so special characters are escaped. Introduce optional fields without breaking older readers.',
    practice: 'Include the unit in the field name. Round-trip a sample and compare the decoded values.',
    before: '{"amount":"9.50"}',
    after: '{"amount_cents":950}',
    why: 'An integer unit avoids floating-point ambiguity and string parsing.',
    exercise: 'A customer code is 007. Should the message encode it as a number?',
    solution: 'Keep it as text to preserve the two leading zeros.',
    takeaway: 'A contract gives both programs the same interpretation.',
    quiz: [
      [
        'Which data type preserves leading zeros in a customer code?',
        'String',
        'Integer',
        'Boolean',
        'An identifier can contain significant formatting.',
      ],
      [
        'What converts a record to a message?',
        'Serialization',
        'Sorting',
        'Indexing',
        'Serialization produces a transport representation.',
      ],
      [
        'Which change keeps older applications able to read new messages?',
        'A compatible optional field',
        'Renaming required keys',
        'Changing cents to dollars silently',
        'Older consumers should still interpret existing fields correctly.',
      ],
    ],
  },
  27: {
    title: 'Understanding APIs',
    skills: 'REST, SOAP, HTTP requests, responses and failures',
    goal: 'Choose a request method and handle success, missing data and service failures.',
    scene: 'A product lookup shows a blank card whenever the catalog service cannot respond.',
    concept:
      'A request specifies a method, resource path, headers and sometimes a body. GET retrieves a resource. POST commonly creates a resource. HTTP responses include a status code and possibly a body.',
    depth:
      'REST describes resource-oriented interactions. SOAP uses an XML envelope and a defined operation contract. Check the status before decoding the body. Treat 404 as missing, 401 as needing authentication and 503 as temporary unavailability.',
    practice: 'Use a timeout and bounded retries for safe operations. Never embed real credentials in examples or logs.',
    before: 'decode every response as a product',
    after: 'check status → validate body → display',
    why: 'An error message has a different shape from a successful product record.',
    exercise: 'A product lookup returns 404. Should you keep retrying immediately?',
    solution: 'Show that the item was not found. Repeating the same request will rarely fix a missing ID.',
    takeaway: 'Treat failures as explicit outcomes of the request.',
    quiz: [
      ['Which method reads a product?', 'GET', 'DELETE', 'POST', 'GET expresses retrieval without a requested change.'],
      [
        'What does HTTP status 503 indicate?',
        'Temporary unavailability',
        'Successful creation',
        'Missing resource',
        'A short bounded retry can be appropriate.',
      ],
      [
        'What wraps a SOAP message?',
        'XML envelope',
        'CSV header',
        'SQL table',
        'SOAP encodes its operations in structured XML.',
      ],
    ],
  },
  28: {
    title: 'Connecting Complete Applications',
    skills: 'Middleware, migration, authentication, cloud and recovery',
    goal: 'Coordinate multiple services without creating a duplicate order.',
    scene: 'A shopper retries after a timeout. The first request may already have charged the payment method.',
    concept:
      'Middleware translates and validates messages between services. Authenticate the caller, authorize the operation and check a stable request key. Reserve inventory before payment and record a confirmed order durably.',
    depth:
      'An idempotency key links retries to one outcome. Release reservations after a declined payment. Reconcile an unknown result before charging again. Cloud services still need timeouts and monitoring. For a data migration, map fields, validate counts, test a rollback and switch only after reconciliation.',
    practice: 'Trace a request across services with a correlation ID. Keep payment data and credentials out of logs.',
    before: 'timeout → charge again',
    after: 'timeout → check prior outcome → reconcile',
    why: 'A missing response does not prove a failed operation.',
    exercise: 'A confirmed order arrives twice with the same key. How many payments should exist?',
    solution: 'One. Return the saved outcome for the repeat without charging or reserving again.',
    takeaway: 'Design recovery paths as carefully as the successful workflow.',
    quiz: [
      [
        'What identifies a repeated operation?',
        'Idempotency key',
        'Product description',
        'Current time',
        'A stable key ties retries to the original outcome.',
      ],
      [
        'What follows a declined charge?',
        'Release the reservation',
        'Ship immediately',
        'Charge indefinitely',
        'Compensation returns stock to a usable state.',
      ],
      [
        'How do you check a migration?',
        'Compare counts and representative records',
        'Delete the source first',
        'Assume success',
        'Reconciliation catches omissions and incorrect mappings.',
      ],
    ],
  },
};
