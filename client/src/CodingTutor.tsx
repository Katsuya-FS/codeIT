import { useEffect, useId, useRef, useState } from "react";
import { apiFetch } from "./api";
import { ConversationComposer, ConversationThread, type ConversationMessage } from "./Conversation";

type Assessment = { status: "passed" | "failed" | "unavailable"; passed: number; total: number };
type Criterion = "correctness" | "readability" | "maintainability" | "efficiency" | "robustness";
type CriterionResult = { criterion: Criterion; points: number | null; weight: number; score: number | null; evidence: string; improvement: string; line?: number };
type ReviewOrigin = "Submitted solution" | "Question";
type ReviewRequest = { source: string; origin: ReviewOrigin; question?: string };
type TutorReply = { total?: number | null; answer?: string; assessment?: Assessment | null; rubric?: CriterionResult[]; message?: string };

const criterionNames: Record<Criterion, string> = {
  correctness: "Correctness",
  readability: "Readability",
  maintainability: "Maintainability",
  efficiency: "Efficiency",
  robustness: "Robustness",
};

function TutorReview({ rubric, assessment, task, total }: {
  total?: number | null;
  rubric: CriterionResult[];
  assessment?: Assessment | null;
  task: ReviewRequest;
}) {
  const status = assessment?.status;
  return (
    <div className="tutor-review">
      <div className="tutor-review-summary">
        <span>{task.origin}</span>
        {status && <strong className={`tutor-result tutor-${status}`}>
          {status === "passed" ? "All checks passed" : status === "failed" ? "A few cases still need attention" : "We couldn’t check this yet"}
        </strong>}
      </div>
      <div className="advisory-score"><span>Advisory assessment</span>
        <strong>{total == null ? "Pending" : total + " / 100"}</strong>
      </div>
      <ul className="tutor-rubric" aria-label="Code quality rubric">
        {rubric.map(item => (
          <li key={item.criterion}>
            <div className="tutor-criterion">
              <strong>{criterionNames[item.criterion]}</strong>
              <span>{item.points == null ? "Pending" : `${item.points} / ${item.weight}`}</span>
            </div>
            {item.points != null && <progress value={item.points} max={item.weight} aria-label={criterionNames[item.criterion]}/>}
            <div className="tutor-evidence">
              {item.line && <span>Line {item.line} </span>}
              {item.evidence}
            </div>
            <div className="tutor-next-step">{item.improvement}</div>
          </li>
        ))}
      </ul>
      <details className="tutor-source">
        <summary>View reviewed code</summary>
        <pre tabIndex={0} aria-label="Reviewed source code"><code>{task.source}</code></pre>
      </details>
    </div>
  );
}

export default function CodingTutor({ challengeId, token, readSource, submitted, hint }: {
  challengeId: string; token: string; readSource: () => string; submitted?: string; hint: string;
}) {
  const titleId = useId();
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState<{ id: number; task: ReviewRequest }>();
  const nextId = useRef(0);
  const inFlight = useRef<AbortController | null>(null);
  useEffect(() => () => inFlight.current?.abort(), []);

  async function review(task: ReviewRequest, retryId?: number) {
    if (!token) return;
    if (inFlight.current) return;
    const request = new AbortController();
    inFlight.current = request;
    if (retryId) setMessages(current => current.filter(message => message.id !== retryId));
    else if (task.question) {
      const userMessage: ConversationMessage = { id: ++nextId.current, speaker: "you", text: task.question };
      setMessages(current => [...current, userMessage]);
    }
    setRetry(undefined);
    setBusy(true);
    try {
      const response = await apiFetch(`/challenges/${challengeId}/coach`, {
        method: "POST", headers: { "Content-Type": "application/json" }, signal: request.signal,
        body: JSON.stringify({
          code: task.source, question: task.question,
          conversation: task.question ? messages.filter(message => !message.failed).slice(-8)
            .map(message => `${message.speaker === "you" ? "Learner" : "Tutor"}: ${message.text}`).join("\n").slice(-8000) : undefined,
        }),
      });
      const payload = await response.json().catch(() => ({})) as TutorReply;
      if (request.signal.aborted) return;
      if (!response.ok || !payload.answer || !Array.isArray(payload.rubric)) {
        throw new Error(payload.message || "Coding Tutor is temporarily unavailable. Please try again.");
      }
      const reply: ConversationMessage = {
        id: ++nextId.current, speaker: "assistant", text: payload.answer,
        detail: task.origin === "Submitted solution" && payload.rubric.length ? <TutorReview total={payload.total} rubric={payload.rubric} assessment={payload.assessment} task={task} /> : undefined,
      };
      setMessages(current => [...current, reply]);
    } catch (error) {
      if (request.signal.aborted) return;
      const failure: ConversationMessage = {
        id: ++nextId.current, speaker: "assistant", failed: true,
        text: (task.origin === "Submitted solution" ? "Quality assessment pending. " : "") + (error instanceof Error ? error.message : "Coding Tutor is temporarily unavailable."),
      };
      setRetry({ id: failure.id, task });
      setMessages(current => [...current, failure]);
    } finally {
      if (inFlight.current === request) {
        inFlight.current = null;
        if (!request.signal.aborted) setBusy(false);
      }
    }
  }

  return (
    <aside tabIndex={-1} className="conversation-panel tutor-conversation" aria-labelledby={titleId}>
      <header className="conversation-header">
        <div>
          <h2 id={titleId}>Coding Tutor</h2>
          <p>Questions and reviews send your code to Gemini. Only automated tests determine completion.</p>
        </div>
      </header>
      <ConversationThread title="Coding Tutor" messages={messages}
        pending={busy ? "Reviewing your code…" : undefined}
        retry={retry ? { id: retry.id, run: () => void review(retry.task, retry.id) } : undefined}
        empty={<div className="conversation-empty">
          <strong>Something to try</strong><p>{hint}</p>
          <div className="conversation-suggestions">
            {["Explain the instructions", "Help me understand an error"].map(prompt =>
              <button type="button" key={prompt} disabled={busy} onClick={() => setQuestion(prompt + ". ")}>{prompt}</button>)}
          </div>
        </div>}
      />
      <ConversationComposer label="Ask Coding Tutor" value={question} placeholder="Ask for a hint or feedback"
        pending={busy || !token} onChange={setQuestion}
        onSend={() => {
          void review({ origin: "Question", source: readSource(), question: question.trim() });
          setQuestion("");
        }}
        action={<button type="button" className="conversation-secondary" disabled={busy || !token}
          onClick={() => void review({ origin: "Question", source: readSource(), question: "Give me one more hint for the next step." })}>Another hint</button>}
      />
      {submitted !== undefined && <button className="mentor-assess" disabled={busy || !token}
        onClick={() => void review({origin:"Submitted solution", source:submitted})}>
        Review submitted code with Gemini
      </button>}
    </aside>
  );
}
