import { questionSupport } from '../question-support';
import { walkthrough } from './walkthrough';
import { languages, names, contentId, challengeId, type Language } from '../fundamentals-v1/challenges';
import { topics, chapters } from './topics';

// Each short trace isolates a decision in the lesson. Advanced library examples
// are read-only snippets and never enter the console interpreter.
function demonstrations(lang: Language) {
  const choice = (j: string, p: string, c: string) => (lang === 'java' ? j : lang === 'python' ? p : c);
  const extras: [string, string, string, string, string][] = [
    [
      'int fee = age < 18 ? 5 : 9;',
      'fee = 5 if age < 18 else 9',
      'int fee = age < 18 ? 5 : 9;',
      'age 16 → 5',
      'A conditional selects one of two amounts.',
    ],
    [
      'try { Integer.parseInt("x"); } catch (NumberFormatException e) { System.out.println("Retry"); }',
      'try:\n    int("x")\nexcept ValueError:\n    print("Retry")',
      'if (!int.TryParse("x", out int count)) Console.WriteLine("Retry");',
      'Retry',
      'Conversion can fail before range checks run.',
    ],
    [
      'static int twice(int n) { return n * 2; }',
      'def twice(n):\n    return n * 2',
      'static int Twice(int n) { return n * 2; }',
      '4 → 8',
      'A pure helper returns a value and leaves presentation to its caller.',
    ],
    [
      'var names = new ArrayList<String>();\nnames.add("Ana");',
      'names = []\nnames.append("Ana")',
      'var names = new List<string>();\nnames.Add("Ana");',
      '[Ana]',
      'A dynamic collection grows in memory. Saving still requires a separate write.',
    ],
    [
      'for (int pay : amounts) total += pay;',
      'total = sum(amounts)',
      'foreach (int pay in amounts) total += pay;',
      '[10, 12] → 22',
      'Start total at zero and include every row.',
    ],
    [
      'class Item { int stock; Item(int n) { stock = n; } }',
      'class Item:\n    def __init__(self, n):\n        self.stock = n',
      'class Item { public int Stock { get; } public Item(int n) { Stock = n; } }',
      'Item(3) → stock 3',
      'The constructor stores one value per instance.',
    ],
    [
      'class Bike extends Vehicle { public int wheels() { return 2; } }',
      'class Bike(Vehicle):\n    def wheels(self):\n        return 2',
      'class Bike : Vehicle { public override int Wheels() => 2; }',
      'Bike → 2',
      'Assume Vehicle declares the operation. Bike supplies its behavior.',
    ],
    [
      'button.addActionListener(e -> borrow());',
      'button.configure(command=borrow)',
      'button.Click += (s, e) => Borrow();',
      'Click → borrow request',
      'Register a handler to run later, when the event occurs.',
    ],
    [
      'int[] alias = ids; alias[0] = 5;',
      'alias = ids\nalias[0] = 5',
      'int[] alias = ids; alias[0] = 5;',
      'ids[0] → 5',
      'The two names share a collection.',
    ],
    [
      'var q = new ArrayDeque<Integer>();\nq.add(4); q.add(7); q.remove();',
      'from collections import deque\nq = deque([4, 7])\nq.popleft()',
      'var q = new Queue<int>();\nq.Enqueue(4); q.Enqueue(7); q.Dequeue();',
      '[7]',
      'A queue removes 4 because it arrived first.',
    ],
    [
      'int sum(int n) { return n == 0 ? 0 : n + sum(n-1); }',
      'def total(n):\n    return 0 if n == 0 else n + total(n-1)',
      'int Sum(int n) => n == 0 ? 0 : n + Sum(n-1);',
      '3 → 3 + 2 + 1 + 0 = 6',
      'For nonnegative input each call decreases n.',
    ],
    [
      'var seen = new HashSet<Integer>(); seen.add(5); seen.add(5);',
      'seen = {5, 5}',
      'var seen = new HashSet<int> {5, 5};',
      '{5}',
      'A set retains one copy of each key.',
    ],
    [
      'record Course(int id, String name) {}',
      'course = {"id": 7, "name": "Art"}',
      'record Course(int Id, string Name);',
      '7 → Art',
      'A record maps fields to columns. The database still enforces uniqueness.',
    ],
    [
      'connection.rollback();',
      'connection.rollback()',
      'transaction.Rollback();',
      'Pending writes canceled',
      'Invoke rollback on failure inside an active transaction.',
    ],
    [
      'var statement = connection.prepareStatement("SELECT name FROM items WHERE id = ?");',
      'cursor.execute("SELECT name FROM items WHERE id = ?", (7,))',
      'command.CommandText = "SELECT name FROM items WHERE id = @id";',
      'Row matching bound ID 7',
      'Bind the ID separately. Placeholder syntax depends on the driver.',
    ],
    [
      'var data = Map.of("count", 3);',
      'data = {"count": 3}',
      'var data = new { count = 3 };',
      '{"count":3}',
      'A serializer converts this value to JSON.',
    ],
    [
      'int status = response.statusCode();',
      'status = response.status',
      'int status = (int)response.StatusCode;',
      '200 → success',
      'Inspect the response status before using its body.',
    ],
    [
      'var prior = receipts.get(key);',
      'prior = receipts.get(key)',
      'receipts.TryGetValue(key, out var prior);',
      'Known key → existing receipt',
      'In a real service enforce uniqueness in durable storage too.',
    ],
  ];
  return extras.map(([j, p, c, result, note]) => {
    return {
      example: { code: choice(j, p, c), output: result, explanation: note },
      comparison: lang === 'java' ? { language: 'csharp', code: c } : { language: 'java', code: j },
      csharp: c,
    };
  });
}

export const collegeLessons = languages.flatMap((language) => {
  const examples = demonstrations(language);
  const [types, gui, db, http, naming] = {
    java: ['ArrayList', 'Swing', 'JDBC', 'HttpClient', 'camelCase methods and PascalCase classes'],
    python: ['list', 'Tkinter', 'DB-API', 'Python HTTP clients', 'snake_case functions and PascalCase classes'],
    csharp: ['List<T>', 'WinForms', 'ADO.NET', 'HttpClient', 'PascalCase methods and camelCase locals'],
  }[language];
  return examples.map((demo, i) => {
    const { example, comparison, csharp } = demo;
    const { code, output, frames } = walkthrough(language, i + 11);
    const sequence = i + 11,
      topic = topics[sequence];
    const chapter = chapters.find((m) => m.language === language && sequence >= m.start && sequence <= m.end)!;
    const questions = topic.quiz.map(([prompt, answer, b, c, explanation], k) => {
      const correct = (i + k * 2) % 3,
        options = [b, c];
      options.splice(correct, 0, answer);
      return { prompt, options, correct, explanation, ...questionSupport(language, sequence, k) };
    });
    const syntaxByTopic: Record<number, string> = {
      11:
        'Test < for a strict limit and <= for an inclusive one. ' +
        (language === 'python' ? 'Indent the actions beneath if.' : 'Use braces to group related actions.'),
      12:
        language === 'java'
          ? 'Catch NumberFormatException when converting text to an integer. Use try-with-resources to close a file even if reading fails.'
          : language === 'python'
            ? 'Catch ValueError when converting user input with int(). A with block closes a file even if processing fails.'
            : 'Use int.TryParse to test a conversion. Use a using statement to release a file handle even after an exception.',
      13:
        'Follow ' +
        naming +
        '. ' +
        (language === 'python'
          ? 'A docstring beneath def can describe input units and the return value.'
          : language === 'java'
            ? 'Use Javadoc to describe a public method’s parameters and return value.'
            : 'Use XML documentation to describe a public method’s contract.'),
      14:
        types +
        ' can grow while records arrive. ' +
        db +
        ' connects the storage layer to a database. A ' +
        gui +
        ' screen should delegate storage operations to a separate component.',
      15:
        'Use whole cents in this runner. For larger reports, choose ' +
        (language === 'python'
          ? 'Decimal with a documented rounding rule.'
          : language === 'java'
            ? 'BigDecimal with an explicit rounding mode.'
            : 'decimal with an explicit rounding policy.'),
      16:
        language === 'python'
          ? 'Use self to refer to the current instance. __init__ receives the initial values for that instance.'
          : 'A constructor shares the class name and has no return type. Use this to distinguish a field from a parameter.',
      17:
        language === 'java'
          ? 'Use extends for a superclass and implements for an interface. @Override helps the compiler catch a signature mismatch.'
          : language === 'python'
            ? 'Put the base class in parentheses after the class name. A leading underscore signals internal use.'
            : 'Use a colon to declare a base type. Mark the base method abstract or virtual and the specialized method override.',
      18:
        gui +
        ' routes events to handlers. ' +
        (language === 'python'
          ? 'Pass the function itself as command. Calling it immediately would run it during setup.'
          : 'Attach the handler once during setup to avoid duplicate actions.'),
      19: types + ' supports indexed access. Copying a reference to another variable still points to the same collection.',
      20:
        'For a FIFO queue, use ' +
        (language === 'python'
          ? 'deque.append and deque.popleft.'
          : language === 'java'
            ? 'ArrayDeque.addLast and removeFirst.'
            : 'Queue<T>.Enqueue and Dequeue.') +
        ' Check for emptiness before removal.',
      21:
        'Stay within 32 nested calls in CodeIT. Use ' +
        (language === 'python' ? 'a list' : language === 'java' ? 'ArrayDeque' : 'Stack<T>') +
        ' to hold pending work explicitly on deep traversals.',
      22:
        'For membership use ' +
        (language === 'python'
          ? 'set. Use dict'
          : language === 'java'
            ? 'HashSet. Use HashMap'
            : 'HashSet<T>. Use Dictionary<TKey,TValue>') +
        ' for key-to-value lookups. Do not rely on a hash to preserve service order.',
      23:
        'A record in memory can model a row. With ' +
        db +
        ', persist both the entity and its key. The database enforces the relationships even when another client writes.',
      24:
        'With ' +
        db +
        ', use the same transaction for both updates. Roll it back if either write fails. A connection without an active transaction may commit each statement separately.',
      25:
        db +
        ' supports parameter binding. Supply user values separately from the query text. In the simulator use fixed dataset literals.',
      26:
        language === 'python'
          ? 'json.dumps converts a dictionary to JSON. Use json.loads to parse it back.'
          : language === 'java'
            ? 'Map.of builds a record of keys and values. A JSON library serializes it into text for transport.'
            : 'System.Text.Json.JsonSerializer.Serialize converts an object into a JSON message.',
      27:
        http +
        ' can handle real requests in a full application. In CodeIT you inspect local responses without a network connection.',
      28: 'Use a persistent uniqueness constraint on the request key. A local lookup alone cannot coordinate concurrent requests across multiple application instances.',
    };
    const languageNote = names[language] + ' · ' + syntaxByTopic[sequence];
    const details = {
      sequence,
      language,
      title: topic.title,
      objective: topic.goal,
      scenario: topic.scene,
      concept: topic.concept,
      syntax: code.split('\n')[frames[1].line - 1].trim(),
      code,
      output,
      trace: frames.map((f) => f.explanation),
      frames,
      questions,
      checks: questions.map((q) => [q.prompt, q.explanation]),
      mistake: topic.why,
      practice: topic.practice,
      documentation: {
        heading: topic.skills,
        explanation: topic.depth,
        languageNote,
        example,
        correction: { before: topic.before, after: topic.after, why: topic.why },
        exercise: topic.exercise,
        solution: topic.solution,
        takeaway: topic.takeaway,
      },
      illustrative: true,
      comparisons: [comparison, ...(language === 'python' ? [{ language: 'csharp', code: csharp }] : [])],
      prior: sequence === 11 ? 'Build a console application' : topics[sequence - 1].title,
      minutes: sequence === chapter.end ? 18 : 12,
      subject: chapter.subject,
      skills: topic.skills,
    };
    return {
      id: contentId(language, 2, sequence),
      versionId: contentId(language, 3, sequence),
      sequence,
      language,
      moduleId: chapter.id,
      details,
      content: [
        topic.goal,
        topic.scene,
        topic.concept,
        topic.depth,
        code,
        topic.practice,
        topic.exercise,
        topic.takeaway,
      ].join('\n\n'),
      exercises: [challengeId(language, sequence + 5)],
    };
  });
});
