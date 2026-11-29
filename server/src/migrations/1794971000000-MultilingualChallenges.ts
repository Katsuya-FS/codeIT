import { MigrationInterface, QueryRunner } from 'typeorm';

export class MultilingualChallenges1794971000000 implements MigrationInterface {
  name = 'MultilingualChallenges1794971000000';

  private async hasIndex(q: QueryRunner, name: string): Promise<boolean> {
    const [row] = await q.query('SELECT COUNT(*) AS total FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?', ['CodingChallenges', name]);
    return Number(row?.total ?? 0) > 0;
  }

  async up(q: QueryRunner): Promise<void> {
    if (!await q.hasColumn('CodingChallenges', 'language')) await q.query("ALTER TABLE `CodingChallenges` ADD COLUMN `language` varchar(16) NOT NULL DEFAULT 'java' AFTER `id`");
    if (await this.hasIndex(q, 'UQ_CodingChallenges_sequence')) await q.query('ALTER TABLE `CodingChallenges` DROP INDEX `UQ_CodingChallenges_sequence`');
    if (!await this.hasIndex(q, 'UQ_CodingChallenges_language_sequence')) await q.query('ALTER TABLE `CodingChallenges` ADD UNIQUE KEY `UQ_CodingChallenges_language_sequence` (`language`,`sequence`)');
    const challenges = [
      ['1b420001-51e8-4b7c-9e01-000000000001','python','Hello, Python!','Print exactly: Hello, Python! This warm-up checks basic console output.','beginner','print("Hello, Python!")','','Hello, Python!',1],
      ['1b420001-51e8-4b7c-9e01-000000000002','python','Add two numbers','Read two whole numbers and print their sum.','beginner','a = int(input())\nb = int(input())\nprint(a + b)','3\n4','7',2],
      ['1b420001-51e8-4b7c-9e01-000000000003','python','Even or odd','Read one whole number. Print Even when divisible by 2, otherwise print Odd.','beginner','n = int(input())\nif n % 2 == 0:\n    print("Even")\nelse:\n    print("Odd")','8','Even',3],
      ['1b420001-51e8-4b7c-9e01-000000000004','python','Sum from 1 to N','Read a positive integer N and print the sum of every integer from 1 through N.','beginner','n = int(input())\ntotal = 0\nfor i in range(1, n + 1):\n    total += i\nprint(total)','5','15',4],
      ['1b420001-51e8-4b7c-9e01-000000000005','python','Reverse a word','Read one word and print its characters in reverse order.','intermediate','word = input()\nprint(word[::-1])','code','edoc',5],
      ['1b420001-51e8-4b7c-9e01-000000000006','csharp','Hello, C#!','Print exactly: Hello, C#! This warm-up checks basic console output.','beginner','using System;\n\npublic class Program {\n    public static void Main(string[] args) {\n        Console.WriteLine("Hello, C#!");\n    }\n}','','Hello, C#!',1],
      ['1b420001-51e8-4b7c-9e01-000000000007','csharp','Add two numbers','Read two whole numbers and print their sum.','beginner','using System;\n\npublic class Program {\n    public static void Main(string[] args) {\n        int a = int.Parse(Console.ReadLine());\n        int b = int.Parse(Console.ReadLine());\n        Console.WriteLine(a + b);\n    }\n}','3\n4','7',2],
      ['1b420001-51e8-4b7c-9e01-000000000008','csharp','Even or odd','Read one whole number. Print Even when divisible by 2, otherwise print Odd.','beginner','using System;\n\npublic class Program {\n    public static void Main(string[] args) {\n        int n = int.Parse(Console.ReadLine());\n        if (n % 2 == 0) {\n            Console.WriteLine("Even");\n        } else {\n            Console.WriteLine("Odd");\n        }\n    }\n}','8','Even',3],
      ['1b420001-51e8-4b7c-9e01-000000000009','csharp','Sum from 1 to N','Read a positive integer N and print the sum of every integer from 1 through N.','beginner','using System;\n\npublic class Program {\n    public static void Main(string[] args) {\n        int n = int.Parse(Console.ReadLine());\n        int total = 0;\n        for (int i = 1; i <= n; i++) {\n            total += i;\n        }\n        Console.WriteLine(total);\n    }\n}','5','15',4],
      ['1b420001-51e8-4b7c-9e01-000000000010','csharp','Reverse a word','Read one word and print its characters in reverse order.','intermediate','using System;\nusing System.Linq;\n\npublic class Program {\n    public static void Main(string[] args) {\n        string word = Console.ReadLine();\n        Console.WriteLine(new string(word.Reverse().ToArray()));\n    }\n}','code','edoc',5],
    ] as const;
    for (const row of challenges) await q.query('INSERT IGNORE INTO `CodingChallenges` (`id`,`language`,`title`,`statement`,`difficulty`,`starter_code`,`sample_input`,`sample_output`,`sequence`,`status`) VALUES (?,?,?,?,?,?,?,?,?,?)', [...row, 'published']);

    await q.query("DELETE FROM `ChallengeTestCases` WHERE `id` LIKE '1b420001-51e8-4b7c-9e02-%'");
    const grouped = [
      ['000000000001','1','', 'Hello, Python!'], ['000000000002','2','3\n4','7'], ['000000000002','3','-8\n12','4'],
      ['000000000003','4','8','Even'], ['000000000003','5','7','Odd'], ['000000000004','6','5','15'], ['000000000004','7','10','55'], ['000000000005','8','code','edoc'], ['000000000005','9','level','level'],
      ['000000000006','10','', 'Hello, C#!'], ['000000000007','11','3\n4','7'], ['000000000007','12','-8\n12','4'],
      ['000000000008','13','8','Even'], ['000000000008','14','7','Odd'], ['000000000009','15','5','15'], ['000000000009','16','10','55'], ['000000000010','17','code','edoc'], ['000000000010','18','level','level'],
    ] as const;
    const sampleCases = new Set(['1','2','4','6','8','10','11','13','15','17']);
    for (const [challengeSuffix, caseNum, input, expected] of grouped) {
      const challengeId = `1b420001-51e8-4b7c-9e01-${challengeSuffix}`;
      const caseId = `1b420001-51e8-4b7c-9e02-${caseNum.padStart(12,'0')}`;
      await q.query('INSERT INTO `ChallengeTestCases` (`id`,`challenge_id`,`input_data`,`expected_output`,`is_sample`) VALUES (?,?,?,?,?)', [caseId, challengeId, input, expected, sampleCases.has(caseNum)]);
    }
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query("DELETE FROM `ChallengeTestCases` WHERE `challenge_id` IN (SELECT `id` FROM `CodingChallenges` WHERE `language` IN ('python','csharp'))");
    await q.query("DELETE FROM `PointLedgerEntries` WHERE `source_type` = 'challenge' AND `source_id` IN (SELECT `id` FROM `CodingChallenges` WHERE `language` IN ('python','csharp'))");
    await q.query("DELETE FROM `StudentChallengeCompletions` WHERE `challenge_id` IN (SELECT `id` FROM `CodingChallenges` WHERE `language` IN ('python','csharp'))");
    await q.query("DELETE FROM `ClassroomActivities` WHERE `challenge_id` IN (SELECT `id` FROM `CodingChallenges` WHERE `language` IN ('python','csharp'))");
    await q.query("DELETE FROM `CodingChallenges` WHERE `language` IN ('python','csharp')");
    if (await this.hasIndex(q, 'UQ_CodingChallenges_language_sequence')) await q.query('ALTER TABLE `CodingChallenges` DROP INDEX `UQ_CodingChallenges_language_sequence`');
    if (await q.hasColumn('CodingChallenges', 'language')) await q.query('ALTER TABLE `CodingChallenges` DROP COLUMN `language`');
    if (!await this.hasIndex(q, 'UQ_CodingChallenges_sequence')) await q.query('ALTER TABLE `CodingChallenges` ADD UNIQUE KEY `UQ_CodingChallenges_sequence` (`sequence`)');
  }
}
