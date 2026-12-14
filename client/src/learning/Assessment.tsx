import { CheckCircle2, Lightbulb } from "lucide-react";

export type Comparison = { input: string; expected: string; actual: string; passed: boolean };
export type Grade = {
  status: "passed" | "failed" | "error"; message: string; output: string; completed: boolean; pointsAwarded: number;
  passed: number; total: number; correctness: number; sample: Comparison; hidden: { passed: number; total: number };
};

export function diagnostic(message: string) {
  if (/indent/i.test(message)) return "Check that each nested line uses four more spaces than its parent.";
  if (/expected ";"/i.test(message)) return "Check the line above the error for a missing semicolon.";
  if (/not defined/i.test(message)) return "Check the spelling and capitalization of the name and where it was declared.";
  if (/division by zero/i.test(message)) return "Check the divisor before dividing. What should happen if it is zero?";
  if (/input|whole number/i.test(message)) return "Compare what your program reads with the example, one input at a time.";
  if (/iteration|instruction limit/i.test(message)) return "Follow the counter through two iterations. Can it reach the stopping condition?";
  if (/out of range|index/i.test(message)) return "Check the first and last positions. The last index is one less than the length.";
  return "Start at the first error and check the surrounding brackets, names and punctuation.";
}

export function Assessment({ sample, grade, hint, review }: {
  sample: Comparison; grade?: Grade; hint: string; review: () => void;
}) {
  const passed = grade ? grade.completed : sample.passed;
  const error = grade?.status === "error";
  return <section className="test-report" aria-label="Test results" data-success={passed}>
    <div role="status">
      <header>
        {passed ? <CheckCircle2 size={19}/> : <Lightbulb size={19}/>}
        <strong>{grade ? passed ? "Nicely done! Your solution works." : error ? "Let’s fix this together" :
          sample.passed ? "The example works. Let’s check another case." : "Let’s try another approach"
          : passed ? "Your example works!" : "Your output is a little different"}</strong>
        {!!grade?.pointsAwarded && <b>+{grade.pointsAwarded} EXP</b>}
      </header>
      <p>{error ? diagnostic(grade.message) : passed ? grade ? "You can keep experimenting or move on." :
        "Try another input or submit your solution when you’re ready." : hint}</p>
    </div>
    {error && <pre className="error-detail">{grade.message}</pre>}
    {!error && (!grade || !sample.passed) && <div className="comparison">
      <div>Expected output<pre>{sample.expected}</pre></div>
      <div>Your output<pre>{sample.actual || "(no output)"}</pre></div>
    </div>}
    {grade && <details className="score-details">
      <summary>View detailed assessment</summary>
      <progress aria-label="Tests passed" value={grade.passed} max={grade.total}/>
      <div className="report-summary">
        <span>Public sample <strong>{sample.passed ? "Passed" : "Try again"}</strong></span>
        {grade.hidden.total > 0 && <span>Hidden tests <strong>{grade.hidden.passed} / {grade.hidden.total}</strong></span>}
        <span>Correctness <strong>{Number((50 * grade.passed / grade.total).toFixed(2))} / 50 · {grade.correctness}%</strong></span>
      </div>
      {sample.passed && <div className="comparison"><div>Expected output<pre>{sample.expected}</pre></div>
        <div>Your output<pre>{sample.actual}</pre></div></div>}
      <p>The optional review covers readability, maintainability, efficiency and robustness. It doesn’t affect EXP.</p>
      <button className="quiet-btn" onClick={review}>Open Coding Tutor</button>
    </details>}
  </section>;
}
