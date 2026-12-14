import { CheckCircle2, CircleAlert } from "lucide-react";

export type Comparison = { input: string; expected: string; actual: string; passed: boolean };
export type Grade = {
  status: "passed" | "failed" | "error"; message: string; output: string; completed: boolean; pointsAwarded: number;
  passed: number; total: number; correctness: number; sample: Comparison; hidden: { passed: number; total: number };
};

export function Assessment({ sample, grade }: { sample: Comparison; grade?: Grade }) {
  const passed = grade ? grade.completed : sample.passed;
  return <section className="test-report" aria-label="Test results" data-success={passed}>
    <header>
      {passed ? <CheckCircle2 size={19} /> : <CircleAlert size={19} />}
      <strong>{grade ? passed ? "All tests passed" : grade.status === "error" ? "Program error" : "Needs improvement"
        : passed ? "Sample passed" : "Sample mismatch"}</strong>
      {grade && <b>{grade.correctness}% correct</b>}
    </header>
    {grade && <progress aria-label="Tests passed" value={grade.passed} max={grade.total} />}
    <div className="report-summary">
      <span>Public sample <strong>{sample.passed ? "Passed" : "Failed"}</strong></span>
      {grade && <>
        {grade.hidden.total > 0 && <span>Hidden tests <strong>{grade.hidden.passed} / {grade.hidden.total}</strong></span>}
        <span>Correctness <strong>{Number((50 * grade.passed / grade.total).toFixed(2))} / 50</strong></span>
        <span>Reward <strong>+{grade.pointsAwarded} EXP</strong></span>
      </>}
    </div>
    <div className="comparison">
      <div>Expected output<pre>{sample.expected}</pre></div>
      <div>Your output<pre>{sample.actual || "(no output)"}</pre></div>
    </div>
    {!passed && grade?.status !== "error" && <p>{sample.passed
      ? "The example passed. Try other inputs, including the limits in the instructions."
      : "Check the calculation, capitalization, spacing and line breaks against the example."}</p>}
    {!grade && <p>Sample run only. Submit for grading to record completion.</p>}
  </section>;
}
