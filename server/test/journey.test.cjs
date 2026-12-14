const test = require('node:test');
const assert = require('node:assert/strict');
const { lessons } = require('../src/learning/fundamentals-v1/lessons');
const { challenges, languages } = require('../src/learning/fundamentals-v1/challenges');
const { activities, milestones, practiceHints } = require('../src/learning/journey');

test('all lesson steps have distinct answer choices, explanations and code-linked traces', () => {
  assert.equal(lessons.length, 30);
  for (const unit of lessons) {
    const { questions, frames } = activities(unit);
    const lines = unit.details.code.split('\n');
    assert.equal(questions.length, 3);
    questions.forEach(({ prompt, options, correct, explanation }, i) => {
      assert.equal(prompt, unit.details.checks[i][0]);
      assert.equal(explanation, unit.details.checks[i][1]);
      assert.equal(new Set(options).size, 3);
      assert.ok(options[correct]);
    });
    assert.equal(frames.length, 3);
    for (const frame of frames) {
      assert.ok(lines[frame.line - 1]?.trim(), unit.details.title);
      assert.ok(frame.state && frame.explanation);
      assert.ok(unit.details.output.startsWith(frame.output));
    }
    assert.equal(frames.at(-1).output, unit.details.output);
    assert.match(lines[frames.at(-1).line-1], /print|WriteLine/);
  }
});

test('each challenge is linked to a same-language lesson and has a local hint', () => {
  assert.equal(practiceHints.size, 45);
  for (const task of challenges) {
    assert.ok(practiceHints.get(task.id));
    const links = lessons.filter(unit => unit.exercises.includes(task.id));
    assert.equal(links.length, 1);
    assert.equal(links[0].language, task.language);
  }
});

test('milestones are language-specific, ignore instructor content and count repeat completions once', () => {
  const empty = { lessonCount: 0, challengeCount: 0, project: false };
  for (const language of languages) {
    const units = lessons.filter(unit => unit.language === language).map(unit => unit.id);
    const tasks = challenges.filter(task => task.language === language).map(task => task.id);
    const early = milestones([units[0], units[0], 'custom'], [tasks[0], tasks[0], 'custom']);
    assert.deepEqual(early[language], {lessonCount:1, challengeCount:1, project:false});
    assert.equal(milestones([], [tasks.at(-1)])[language].project, true);
    const complete = milestones(units, tasks);
    assert.deepEqual(complete[language], {lessonCount:10, challengeCount:15, project:true});
    for (const other of languages.filter(l => l !== language)) assert.deepEqual(complete[other], empty);
  }
});
