import { MigrationInterface, QueryRunner } from 'typeorm';

export class PythonAndCSharpLessons1794972000000 implements MigrationInterface {
  name = 'PythonAndCSharpLessons1794972000000';

  async up(q: QueryRunner): Promise<void> {
    const modules = [
      ['1b420002-51e8-4b7c-9e01-000000000001', 'Python Foundations', 2],
      ['1b420002-51e8-4b7c-9e01-000000000002', 'C# Foundations', 3],
    ] as const;
    const lessons = [
      ['python','Your first Python program','Python runs instructions from top to bottom. The print() function displays text. Unlike Java, a short Python program does not need a class or a main method. Indentation groups statements into blocks, and most lines do not end with a semicolon.\n\nprint("Hello, Python!")\n\nTry it\nChange the message and run the program. Text inside quotes is a string. Keep the parentheses around the value you want print() to display.'],
      ['python','Variables and data types','A variable is a name for a value. Python determines a value’s type as your program runs, so you do not write a type before the variable name.\n\nname = "Ari"\nage = 19\nscore = 92.5\nenrolled = True\n\nStrings hold text, integers hold whole numbers, floats hold decimal numbers, and booleans are True or False. Use clear names and remember that Python treats uppercase and lowercase letters as different.'],
      ['python','Expressions and operators','Expressions combine values to produce a result. Python supports +, -, *, /, //, and % for arithmetic. Use parentheses to make the order of operations clear.\n\npoints = 17 + 5\nremainder = 17 % 5\naverage = (17 + 5) / 2\n\nUse ==, !=, <, and > to compare values. The operators and, or, and not combine or reverse conditions. A single = assigns a value; == compares two values.'],
      ['python','Make decisions with if and else','An if statement runs a block when its condition is true. Use elif to check another condition and else for the remaining case. Indentation is required to show which statements belong to each branch.\n\ntemperature = 28\nif temperature > 30:\n    print("Hot")\nelse:\n    print("Comfortable")\n\nA colon starts each block. Keep the indentation consistent, usually four spaces. Combine conditions with and or or.'],
      ['python','Repeat work with loops','A for loop repeats over a sequence. range() is commonly used to count; its stop value is excluded. A while loop repeats as long as its condition stays true.\n\nfor number in range(1, 6):\n    print(number)\n\nCheck that each loop makes progress toward its stopping condition. A condition that never becomes false creates an infinite loop. The indented lines are the loop body.'],
      ['python','Write reusable functions','A function gives a reusable name to a task. Use def to define it, put parameters in parentheses, and indent its body. Use return to send a result back to the caller.\n\ndef add(left, right):\n    return left + right\n\nanswer = add(3, 4)\nprint(answer)\n\nKeep functions focused, choose descriptive names, and return values when another part of the program needs the result.'],
      ['csharp','Your first C# program','A C# program can use Console.WriteLine() to display text. The Main method is where this traditional console program starts. Curly braces mark code blocks, and statements usually end with a semicolon.\n\nusing System;\n\nclass Program {\n    static void Main(string[] args) {\n        Console.WriteLine("Hello, C#!");\n    }\n}\n\nTry it\nChange the message inside the quotation marks. Keep the braces paired and the semicolon after the statement.'],
      ['csharp','Variables and data types','C# is statically typed: declare a type before the variable name. Common types include int for whole numbers, double for decimal numbers, bool for true or false, and string for text.\n\nint age = 19;\ndouble score = 92.5;\nbool enrolled = true;\nstring name = "Ari";\n\nChoose a type that fits the value, use meaningful names, and end each declaration with a semicolon. C# names are case-sensitive.'],
      ['csharp','Expressions and operators','Expressions combine values and operators. Arithmetic includes +, -, *, /, and %. Integer division drops the fractional part; use double values when you need decimals.\n\nint points = 17 + 5;\nint remainder = 17 % 5;\ndouble average = (17 + 5) / 2.0;\n\nCompare values with ==, !=, <, and >. Use && for and, || for or, and ! to negate a condition. A single = assigns; == compares.'],
      ['csharp','Make decisions with if and else','An if statement runs a block when its condition is true. Use else if to check another condition and else for the remaining case. Curly braces make each branch explicit.\n\nint temperature = 28;\nif (temperature > 30) {\n    Console.WriteLine("Hot");\n} else {\n    Console.WriteLine("Comfortable");\n}\n\nConditions must evaluate to bool. Use && and || to combine conditions, and keep braces paired.'],
      ['csharp','Repeat work with loops','A for loop is useful when you know how many times to repeat an action. A while loop repeats as long as its condition remains true.\n\nfor (int number = 1; number <= 5; number++) {\n    Console.WriteLine(number);\n}\n\nCheck that each loop makes progress toward its stopping condition. A condition that never becomes false creates an infinite loop. The loop body is inside the braces.'],
      ['csharp','Write reusable methods','A method names a reusable task. Its return type describes the value it gives back; use void when it returns nothing. Parameters let callers provide inputs.\n\nstatic int Add(int left, int right) {\n    return left + right;\n}\n\nint answer = Add(3, 4);\nConsole.WriteLine(answer);\n\nKeep methods focused, name them with verbs, and return values instead of duplicating calculations.'],
    ] as const;

    for (const [id, title, sequence] of modules) {
      await q.query('INSERT IGNORE INTO `CourseModules` (`id`,`title`,`sequence`,`status`) VALUES (?,?,?,?)', [id, title, sequence, 'published']);
    }
    for (let i = 0; i < lessons.length; i++) {
      const [language, title, content] = lessons[i];
      const moduleId = language === 'python' ? modules[0][0] : modules[1][0];
      const sequence = (i % 6) + 1;
      const suffix = String(i + 1).padStart(12, '0');
      const lessonId = `1b420002-51e8-4b7c-9e02-${suffix}`;
      const versionId = `1b420002-51e8-4b7c-9e03-${suffix}`;
      await q.query('INSERT IGNORE INTO `Lessons` (`id`,`module_id`,`title`,`sequence`,`status`) VALUES (?,?,?,?,?)', [lessonId, moduleId, title, sequence, 'published']);
      await q.query('INSERT IGNORE INTO `LessonVersions` (`id`,`lesson_id`,`version_number`,`content`,`status`,`published_at`) VALUES (?,?,1,?,?,CURRENT_TIMESTAMP(3))', [versionId, lessonId, content, 'published']);
    }
  }

  async down(q: QueryRunner): Promise<void> {
    const lessonIds = Array.from({ length: 12 }, (_, index) => `1b420002-51e8-4b7c-9e02-${String(index + 1).padStart(12, '0')}`);
    for (const id of lessonIds) {
      await q.query('DELETE FROM `LessonVersions` WHERE `id` = ? AND NOT EXISTS (SELECT 1 FROM `LessonCompletions` WHERE `lesson_version_id` = ?)', [`1b420002-51e8-4b7c-9e03-${id.slice(-12)}`, `1b420002-51e8-4b7c-9e03-${id.slice(-12)}`]);
      await q.query('DELETE FROM `Lessons` WHERE `id` = ? AND NOT EXISTS (SELECT 1 FROM `LessonVersions` WHERE `lesson_id` = ?)', [id, id]);
    }
    await q.query("DELETE FROM `CourseModules` WHERE `id` = '1b420002-51e8-4b7c-9e01-000000000001' AND NOT EXISTS (SELECT 1 FROM `Lessons` WHERE `module_id` = '1b420002-51e8-4b7c-9e01-000000000001')");
    await q.query("DELETE FROM `CourseModules` WHERE `id` = '1b420002-51e8-4b7c-9e01-000000000002' AND NOT EXISTS (SELECT 1 FROM `Lessons` WHERE `module_id` = '1b420002-51e8-4b7c-9e01-000000000002')");
  }
}
