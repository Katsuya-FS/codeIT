import { useEffect, useId, useImperativeHandle, useRef, useState, type Ref } from "react";
import { apiFetch } from "./api";
import { ConversationComposer, ConversationThread, type ConversationMessage } from "./Conversation";

type Assessment = { status: "passed" | "failed" | "unavailable"; passed: number; total: number };
type Criterion = "correctness" | "readability" | "maintainability" | "efficiency" | "robustness";
type CriterionResult = { criterion: Criterion; points: number | null; weight: number; score: number | null; evidence: string; improvement: string; line?: number };
type ReviewOrigin = "Manual review" | "After run" | "After grading" | "Question";
type ReviewRequest = { source: string; origin: ReviewOrigin; question?: string };
type TutorReply = { total?: number | null; answer?: string; assessment?: Assessment | null; rubric?: CriterionResult[]; message?: string };

export type CodingTutorHandle = { review: (source: string, origin: "After run" | "After grading") => void };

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
          {status === "passed" ? "All checks passed" : status === "failed" ? "Some checks did not pass" : "Correctness not verified"}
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

export default function CodingTutor({ challengeId, token, readSource, ref }: {
  challengeId: string;
  token: string | null;
  readSource: () => string;
  ref: Ref<CodingTutorHandle>;
}) {
  const titleId = useId();
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState<{ id: number; task: ReviewRequest }>();
  const nextId = useRef(0);
  const inFlight = useRef<AbortController | null>(null);
  const queuedReview = useRef<ReviewRequest>(undefined);
  useEffect(() => () => {
    queuedReview.current = undefined;
    inFlight.current?.abort();
  }, []);

  async function review(task: ReviewRequest, retryId?: number) {
    if (!token) return;
    if (inFlight.current) {
      if (task.origin === "After run" || task.origin === "After grading") queuedReview.current = task;
      return;
    }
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
        detail: payload.rubric.length ? <TutorReview total={payload.total} rubric={payload.rubric} assessment={payload.assessment} task={task} /> : undefined,
      };
      setMessages(current => [...current, reply]);
    } catch (error) {
      if (request.signal.aborted) return;
      const failure: ConversationMessage = {
        id: ++nextId.current, speaker: "assistant", failed: true,
        text: "Quality assessment pending. " + (error instanceof Error ? error.message : "Coding Tutor is temporarily unavailable."),
      };
      setRetry({ id: failure.id, task });
      setMessages(current => [...current, failure]);
    } finally {
      if (inFlight.current === request) {
        inFlight.current = null;
        if (!request.signal.aborted) {
          const next = queuedReview.current;
          queuedReview.current = undefined;
          if (next) void review(next);
          else setBusy(false);
        }
      }
    }
  }

  useImperativeHandle(ref, () => ({
    review: (source, origin) => { void review({ source, origin }); },
  }));

  return (
    <aside tabIndex={-1} className="conversation-panel tutor-conversation" aria-labelledby={titleId}>
      <header className="conversation-header">
        <div>
          <h2 id={titleId}>Coding Tutor</h2>
          <p>Reviews use Gemini and include your code. Only automated tests determine completion.</p>
        </div>
      </header>
      <ConversationThread title="Coding Tutor" messages={messages}
        pending={busy ? "Reviewing your code…" : undefined}
        retry={retry ? { id: retry.id, run: () => void review(retry.task, retry.id) } : undefined}
        empty={<div className="conversation-empty">
          <p>Run, submit, or review your code to see feedback on all five criteria. Reviews are separate from your grade.</p>
        </div>}
      />
      <ConversationComposer label="Ask Coding Tutor" value={question} placeholder="Ask for a hint or feedback"
        pending={busy || !token} onChange={setQuestion}
        onSend={() => {
          void review({ origin: "Question", source: readSource(), question: question.trim() });
          setQuestion("");
        }}
        action={<button type="button" className="conversation-secondary" disabled={busy || !token}
          onClick={() => void review({ origin: "Manual review", source: readSource() })}>Review code</button>}
      />
    </aside>
  );
}
