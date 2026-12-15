import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { BookOpen, Check, ChevronDown, ChevronRight, Lightbulb, NotebookText, RotateCcw } from "lucide-react";
import { useHighlight } from "./LessonArticle";
import "./knowledge-check.css";

export type Question = {
  prompt: string;
  options: string[];
  correct: number;
  explanation: string;
  context?: string;
  hint?: string;
  review?: string;
  code?: string;
  visual?: { columns: string[]; rows: string[][] };
};

type Attempt = { choice?: number; checked?: boolean; show?: boolean; hint?: boolean };

function Snippet({ code, language }: { code: string; language: string }) {
  const tokens = useHighlight(language, code);
  const name = language === "python" ? "Python" : language === "java" ? "Java" : "C#";
  return (
    <pre tabIndex={0} aria-label={name + " example"}>
      <code>
        {tokens?.map((line, i) => (
          <span key={i}>
            {line}
            {i < tokens.length - 1 ? "\n" : ""}
          </span>
        )) ?? code}
      </code>
    </pre>
  );
}

function Recap({ question: q, language }: { question: Question; language: string }) {
  if (!q.context && !q.code && !q.visual) return null;
  return (
    <details className="quiz-recap" open>
      <summary>
        <BookOpen size={17} aria-hidden="true" />
        Lesson recap
        <ChevronDown size={16} aria-hidden="true" />
      </summary>
      {q.context && <p>{q.context}</p>}
      {q.code && <Snippet code={q.code} language={language} />}
      {q.visual && (
        <div className="quiz-data">
          <table aria-label="Example data">
            <thead>
              <tr>
                {q.visual.columns.map((col) => (
                  <th scope="col" key={col}>
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {q.visual.rows.map((row, i) => (
                <tr key={i}>
                  {row.map((cell, j) => (
                    <td key={j}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </details>
  );
}

export function KnowledgeCheck({
  questions,
  language,
  title,
  concept,
  mistake,
  stageLabel,
}: {
  questions: Question[];
  language: string;
  title: string;
  concept: string;
  mistake: ReactNode;
  stageLabel: ReactNode;
}) {
  const [current, select] = useState(0);
  const [answers, setAnswers] = useState<Record<number, Attempt>>({});
  const q = questions[current];
  const state = answers[current] ?? {};
  const update = (patch: Attempt) => setAnswers((old) => ({ ...old, [current]: { ...old[current], ...patch } }));
  const correct = state.checked && state.choice === q.correct;
  const reviewed = state.checked || state.show;
  const id = useId();
  const header = useRef<HTMLHeadingElement>(null);
  const feedback = useRef<HTMLDivElement>(null);
  const firstChoice = useRef<HTMLInputElement>(null);
  const destination = useRef<"question" | "feedback" | "retry" | null>(null);

  // Focus only on explicit navigation. Opening a hint or recap must not move a learner's place.
  useLayoutEffect(() => {
    const jump = destination.current;
    if (!jump) return;
    destination.current = null;
    const node = jump === "question" ? header.current : jump === "retry" ? firstChoice.current : feedback.current;
    node?.focus({ preventScroll: true });
    node?.scrollIntoView({ block: jump === "question" ? "start" : "nearest", behavior: "instant" });
  }, [current, answers]);

  function move(i: number) {
    if (i === current) return;
    destination.current = "question";
    select(i);
  }
  function check(show = false) {
    destination.current = "feedback";
    update(show ? { show: true } : { checked: true });
  }

  return (
    <>
      <div className="glass-panel lesson-main">
        {stageLabel}
        <div className="quick-check">
          <div className="quick-header">
            <h2 tabIndex={-1} ref={header} aria-label={"Quick check, question " + (current + 1) + " of " + questions.length}>
              Quick check
            </h2>
            <div role="group" aria-label="Choose a question">
              {questions.map((_, i) => (
                <button
                  key={i}
                  aria-current={i === current ? "step" : undefined}
                  aria-label={"Question " + (i + 1)}
                  onClick={() => move(i)}
                >
                  {i + 1}
                </button>
              ))}
            </div>
          </div>
          <p className="quiz-intro">Take your time. You can retry or skip any question.</p>
          <Recap key={"recap-" + current} question={q} language={language} />
          <fieldset key={"question-" + current}>
            <legend>{q.prompt}</legend>
            {q.options.map((option, i) => (
              <label key={i} data-answer={(state.show || correct) && q.correct === i}>
                <input
                  ref={i === 0 ? firstChoice : undefined}
                  type="radio"
                  name={id}
                  checked={state.choice === i}
                  onChange={() => update({ choice: i, checked: false, show: false })}
                />
                {option}
                {(state.show || correct) && q.correct === i && <Check size={18} aria-label="Correct answer" />}
              </label>
            ))}
          </fieldset>
          {q.hint && !correct && !state.show && (
            <div className="quiz-hint">
              <button
                className="quiet-btn"
                aria-expanded={!!state.hint}
                aria-controls={id + "-hint"}
                onClick={() => update({ hint: !state.hint })}
              >
                <Lightbulb size={17} aria-hidden="true" />
                {state.hint ? "Hide hint" : "Get a hint"}
              </button>
              <p id={id + "-hint"} hidden={!state.hint}>
                {q.hint}
              </p>
            </div>
          )}
          {reviewed && (
            <div className="check-feedback" role="status" ref={feedback} tabIndex={-1} data-correct={!!correct}>
              <strong>
                {correct ? (
                  <>
                    <Check size={17} />
                    You’ve got it!
                  </>
                ) : state.show ? (
                  "Answer · " + q.options[q.correct]
                ) : (
                  "Let’s look at that again."
                )}
              </strong>
              <p>
                {correct || state.show
                  ? q.explanation
                  : (q.review ?? q.hint ?? "Compare your choice with the lesson example, or open the explanation.")}
              </p>
            </div>
          )}
          <div className="walk-buttons">
            {!reviewed && (
              <button className="learn-btn" disabled={state.choice === undefined} onClick={() => check()}>
                Check my answer
              </button>
            )}
            {reviewed && !correct && (
              <button
                className="quiet-btn"
                onClick={() => {
                  destination.current = "retry";
                  update({ checked: false, choice: undefined, show: false });
                }}
              >
                <RotateCcw size={16} />
                Try again
              </button>
            )}
            {!correct && !state.show && (
              <button className="quiet-btn" onClick={() => check(true)}>
                Show explanation
              </button>
            )}
            {current < questions.length - 1 && (
              <button className="quiet-btn" onClick={() => move(current + 1)}>
                {correct || state.show ? "Next question" : "Skip for now"}
                <ChevronRight size={16} />
              </button>
            )}
          </div>
        </div>
      </div>
      <aside className="glass-panel lesson-side quiz-reference" key={current} aria-label="Lesson reference">
        <span className="guide-label">Lesson reference</span>
        <h2>{title}</h2>
        <details>
          <summary>
            <NotebookText size={18} aria-hidden="true" />
            Review concept
            <ChevronDown size={16} aria-hidden="true" />
          </summary>
          <p>{q.review && !reviewed ? q.review : concept}</p>
        </details>
        {reviewed && (
          <details>
            <summary>
              Common mistake
              <ChevronDown size={16} aria-hidden="true" />
            </summary>
            {mistake}
          </details>
        )}
      </aside>
    </>
  );
}
